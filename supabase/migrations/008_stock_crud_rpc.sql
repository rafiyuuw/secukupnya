-- ============================================================================
-- Migration 007: Stock CRUD, Stock Movements, and Safe Archiving RPCs
-- Secukupnya MVP Schema
--
-- Additive only (no destructive changes):
-- 1. raw_materials: add is_active + archived_at for safe soft-delete/archiving.
-- 2. stock_movements: add direction ('in'/'out') so 'adjustment' can be traced
--    as an increase or decrease (quantity stays positive).
-- 3. Re-create record_sale() to explicitly write direction = 'out' for usage.
-- 4. Atomic RPCs for stock CRUD + movement logging:
--    - create_raw_material(...)
--    - update_raw_material(...)
--    - apply_stock_movement(...)
--    - delete_raw_material(...)  -> hard delete only when unused, else archive
-- All RPCs are SECURITY DEFINER, scoped by p_business_id and role-checked.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. raw_materials: archive support
-- ----------------------------------------------------------------------------
ALTER TABLE public.raw_materials
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_raw_materials_business_active
  ON public.raw_materials(business_id, is_active);

-- ----------------------------------------------------------------------------
-- 2. stock_movements: direction (in/out) alongside positive quantity
-- ----------------------------------------------------------------------------
ALTER TABLE public.stock_movements
  ADD COLUMN IF NOT EXISTS direction TEXT NOT NULL DEFAULT 'in'
  CHECK (direction IN ('in', 'out'));

-- Backfill existing rows without touching their quantity/history.
UPDATE public.stock_movements
SET direction = CASE
  WHEN movement_type IN ('usage', 'waste') THEN 'out'
  ELSE 'in'
END
WHERE (movement_type IN ('usage', 'waste') AND direction <> 'out')
   OR (movement_type = 'purchase' AND direction <> 'in');

CREATE INDEX IF NOT EXISTS idx_stock_movements_material_created_at
  ON public.stock_movements(raw_material_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Re-create record_sale() with explicit direction = 'out'
--    (same logic as migration 006, only adds direction column)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_sale(
  p_business_id UUID,
  p_items JSONB,
  p_payment_method TEXT DEFAULT 'cash',
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sale_id UUID;
  v_total NUMERIC(14, 2) := 0;
  v_item JSONB;
  v_product RECORD;
  v_qty NUMERIC(12, 3);
  v_subtotal NUMERIC(14, 2);
  v_recipe_id UUID;
  v_ing RECORD;
  v_deduct NUMERIC(12, 3);
BEGIN
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a member of business %', p_business_id;
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Sale must contain at least one item';
  END IF;

  INSERT INTO public.sales (business_id, total_amount, payment_method, notes)
  VALUES (p_business_id, 0, p_payment_method, p_notes)
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::NUMERIC(12, 3);
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be greater than 0';
    END IF;

    SELECT id, name, selling_price
    INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
      AND business_id = p_business_id
      AND is_active = TRUE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found or inactive: %', v_item->>'product_id';
    END IF;

    v_subtotal := v_product.selling_price * v_qty;
    v_total := v_total + v_subtotal;

    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal)
    VALUES (v_sale_id, v_product.id, v_qty, v_product.selling_price, v_subtotal);

    SELECT id INTO v_recipe_id
    FROM public.recipes
    WHERE product_id = v_product.id
      AND business_id = p_business_id
      AND is_active = TRUE
    LIMIT 1;

    IF v_recipe_id IS NOT NULL THEN
      FOR v_ing IN
        SELECT ri.raw_material_id, ri.quantity_required, ri.unit AS recipe_unit,
               r.servings, rm.unit AS material_unit, rm.quantity AS current_stock, rm.name AS material_name
        FROM public.recipe_ingredients ri
        JOIN public.recipes r ON r.id = ri.recipe_id
        JOIN public.raw_materials rm ON rm.id = ri.raw_material_id
        WHERE ri.recipe_id = v_recipe_id
          AND ri.quantity_required IS NOT NULL
      LOOP
        IF v_ing.recipe_unit <> v_ing.material_unit THEN
          RAISE EXCEPTION 'Unit mismatch for %: recipe uses %, stock uses %',
            v_ing.material_name, v_ing.recipe_unit, v_ing.material_unit;
        END IF;

        v_deduct := (v_ing.quantity_required / v_ing.servings) * v_qty;

        IF v_ing.current_stock < v_deduct THEN
          RAISE EXCEPTION 'Insufficient stock for %: available %, required %',
            v_ing.material_name, v_ing.current_stock, v_deduct;
        END IF;

        UPDATE public.raw_materials
        SET quantity = quantity - v_deduct
        WHERE id = v_ing.raw_material_id;

        INSERT INTO public.stock_movements (
          business_id, raw_material_id, movement_type, direction, quantity, notes, reference_id, created_by
        )
        VALUES (
          p_business_id,
          v_ing.raw_material_id,
          'usage',
          'out',
          v_deduct,
          'Auto-deduct from sale of ' || v_qty || 'x ' || v_product.name,
          v_sale_id,
          auth.uid()
        );
      END LOOP;
    END IF;
  END LOOP;

  UPDATE public.sales
  SET total_amount = v_total
  WHERE id = v_sale_id;

  RETURN v_sale_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4A. create_raw_material
-- Inserts a material and, when initial quantity > 0, logs a 'purchase' movement
-- in the same transaction.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_raw_material(
  p_business_id UUID,
  p_name TEXT,
  p_category TEXT,
  p_quantity NUMERIC,
  p_unit TEXT,
  p_minimum_stock NUMERIC,
  p_purchase_price NUMERIC
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
  v_name TEXT := btrim(coalesce(p_name, ''));
  v_category TEXT := nullif(btrim(coalesce(p_category, '')), '');
  v_quantity NUMERIC(12, 3) := round(coalesce(p_quantity, 0), 3);
  v_minimum NUMERIC(12, 3) := round(coalesce(p_minimum_stock, 0), 3);
  v_price NUMERIC(14, 2) := round(coalesce(p_purchase_price, 0), 2);
BEGIN
  IF p_business_id IS NULL OR NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses untuk menambah bahan baku.' USING ERRCODE = '42501';
  END IF;

  IF v_name = '' THEN
    RAISE EXCEPTION 'Nama bahan wajib diisi.' USING ERRCODE = '22023';
  END IF;

  IF p_unit IS NULL OR p_unit NOT IN ('kg', 'gram', 'liter', 'ml', 'pcs', 'ikat') THEN
    RAISE EXCEPTION 'Satuan bahan tidak valid.' USING ERRCODE = '22023';
  END IF;

  IF p_quantity IS NULL OR v_quantity < 0 THEN
    RAISE EXCEPTION 'Jumlah stok tidak boleh negatif.' USING ERRCODE = '22023';
  END IF;

  IF p_minimum_stock IS NULL OR v_minimum < 0 THEN
    RAISE EXCEPTION 'Batas minimum stok tidak boleh negatif.' USING ERRCODE = '22023';
  END IF;

  IF p_purchase_price IS NULL OR v_price < 0 THEN
    RAISE EXCEPTION 'Harga beli tidak boleh negatif.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.raw_materials
    WHERE business_id = p_business_id
      AND lower(name) = lower(v_name)
  ) THEN
    RAISE EXCEPTION 'Nama bahan "%" sudah ada di daftar stok.', v_name USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.raw_materials (
    business_id, name, category, quantity, unit, minimum_stock, purchase_price
  )
  VALUES (
    p_business_id, v_name, v_category, v_quantity, p_unit, v_minimum, v_price
  )
  RETURNING id INTO v_id;

  IF v_quantity > 0 THEN
    INSERT INTO public.stock_movements (
      business_id, raw_material_id, movement_type, direction, quantity, notes, created_by
    )
    VALUES (
      p_business_id, v_id, 'purchase', 'in', v_quantity,
      'Stok awal saat bahan ditambahkan', auth.uid()
    );
  END IF;

  RETURN v_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4B. update_raw_material
-- Updates material fields. Any quantity delta is recorded as an 'adjustment'
-- movement (in/out) in the same transaction.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_raw_material(
  p_business_id UUID,
  p_material_id UUID,
  p_name TEXT,
  p_category TEXT,
  p_quantity NUMERIC,
  p_unit TEXT,
  p_minimum_stock NUMERIC,
  p_purchase_price NUMERIC
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old public.raw_materials%ROWTYPE;
  v_name TEXT := btrim(coalesce(p_name, ''));
  v_category TEXT := nullif(btrim(coalesce(p_category, '')), '');
  v_quantity NUMERIC(12, 3) := round(coalesce(p_quantity, 0), 3);
  v_minimum NUMERIC(12, 3) := round(coalesce(p_minimum_stock, 0), 3);
  v_price NUMERIC(14, 2) := round(coalesce(p_purchase_price, 0), 2);
  v_delta NUMERIC(12, 3);
BEGIN
  IF p_business_id IS NULL OR NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses untuk mengubah bahan baku.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_old
  FROM public.raw_materials
  WHERE id = p_material_id
    AND business_id = p_business_id
    AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bahan baku tidak ditemukan atau sudah diarsipkan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_name = '' THEN
    RAISE EXCEPTION 'Nama bahan wajib diisi.' USING ERRCODE = '22023';
  END IF;

  IF p_unit IS NULL OR p_unit NOT IN ('kg', 'gram', 'liter', 'ml', 'pcs', 'ikat') THEN
    RAISE EXCEPTION 'Satuan bahan tidak valid.' USING ERRCODE = '22023';
  END IF;

  IF p_quantity IS NULL OR v_quantity < 0 THEN
    RAISE EXCEPTION 'Jumlah stok tidak boleh negatif.' USING ERRCODE = '22023';
  END IF;

  IF p_minimum_stock IS NULL OR v_minimum < 0 THEN
    RAISE EXCEPTION 'Batas minimum stok tidak boleh negatif.' USING ERRCODE = '22023';
  END IF;

  IF p_purchase_price IS NULL OR v_price < 0 THEN
    RAISE EXCEPTION 'Harga beli tidak boleh negatif.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.raw_materials
    WHERE business_id = p_business_id
      AND lower(name) = lower(v_name)
      AND id <> p_material_id
  ) THEN
    RAISE EXCEPTION 'Nama bahan "%" sudah ada di daftar stok.', v_name USING ERRCODE = '23505';
  END IF;

  v_delta := v_quantity - v_old.quantity;

  UPDATE public.raw_materials
  SET name = v_name,
      category = v_category,
      quantity = v_quantity,
      unit = p_unit,
      minimum_stock = v_minimum,
      purchase_price = v_price
  WHERE id = p_material_id
    AND business_id = p_business_id;

  IF v_delta <> 0 THEN
    INSERT INTO public.stock_movements (
      business_id, raw_material_id, movement_type, direction, quantity, notes, created_by
    )
    VALUES (
      p_business_id,
      p_material_id,
      'adjustment',
      CASE WHEN v_delta > 0 THEN 'in' ELSE 'out' END,
      abs(v_delta),
      'Penyesuaian stok melalui edit bahan',
      auth.uid()
    );
  END IF;

  RETURN p_material_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4C. apply_stock_movement
-- Applies purchase / usage / waste / adjustment atomically and logs history.
-- Never allows negative stock.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_stock_movement(
  p_business_id UUID,
  p_material_id UUID,
  p_movement_type TEXT,
  p_quantity NUMERIC,
  p_direction TEXT,
  p_notes TEXT
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mat public.raw_materials%ROWTYPE;
  v_qty NUMERIC(12, 3) := round(coalesce(p_quantity, 0), 3);
  v_dir TEXT;
  v_new NUMERIC(12, 3);
  v_notes TEXT := nullif(btrim(coalesce(p_notes, '')), '');
BEGIN
  IF p_business_id IS NULL OR NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses untuk mencatat pergerakan stok.' USING ERRCODE = '42501';
  END IF;

  IF p_movement_type IS NULL OR p_movement_type NOT IN ('purchase', 'usage', 'waste', 'adjustment') THEN
    RAISE EXCEPTION 'Jenis pergerakan stok tidak valid.' USING ERRCODE = '22023';
  END IF;

  IF p_quantity IS NULL OR v_qty <= 0 THEN
    RAISE EXCEPTION 'Jumlah pergerakan harus lebih dari 0.' USING ERRCODE = '22023';
  END IF;

  IF p_movement_type = 'purchase' THEN
    v_dir := 'in';
  ELSIF p_movement_type IN ('usage', 'waste') THEN
    v_dir := 'out';
  ELSE
    v_dir := lower(coalesce(p_direction, ''));
    IF v_dir NOT IN ('in', 'out') THEN
      RAISE EXCEPTION 'Arah penyesuaian harus "in" atau "out".' USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT * INTO v_mat
  FROM public.raw_materials
  WHERE id = p_material_id
    AND business_id = p_business_id
    AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bahan baku tidak ditemukan atau sudah diarsipkan.' USING ERRCODE = 'P0002';
  END IF;

  v_new := v_mat.quantity + CASE WHEN v_dir = 'in' THEN v_qty ELSE -v_qty END;

  IF v_new < 0 THEN
    RAISE EXCEPTION 'Stok tidak cukup. Sisa % %, diminta % %.',
      v_mat.quantity, v_mat.unit, v_qty, v_mat.unit USING ERRCODE = '23514';
  END IF;

  UPDATE public.raw_materials
  SET quantity = v_new
  WHERE id = p_material_id
    AND business_id = p_business_id;

  INSERT INTO public.stock_movements (
    business_id, raw_material_id, movement_type, direction, quantity, notes, created_by
  )
  VALUES (
    p_business_id,
    p_material_id,
    p_movement_type,
    v_dir,
    v_qty,
    v_notes,
    auth.uid()
  );

  RETURN v_new;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4D. delete_raw_material
-- Hard delete only when the material has no stock history and is not used by
-- any recipe. Otherwise archive (is_active = false) to preserve FK + history.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_raw_material(
  p_business_id UUID,
  p_material_id UUID
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_history BOOLEAN;
  v_has_recipe BOOLEAN;
BEGIN
  IF p_business_id IS NULL OR NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses untuk menghapus bahan baku.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.raw_materials
    WHERE id = p_material_id AND business_id = p_business_id
  ) THEN
    RAISE EXCEPTION 'Bahan baku tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.stock_movements WHERE raw_material_id = p_material_id
  ) INTO v_has_history;

  SELECT EXISTS (
    SELECT 1 FROM public.recipe_ingredients WHERE raw_material_id = p_material_id
  ) INTO v_has_recipe;

  IF v_has_history OR v_has_recipe THEN
    UPDATE public.raw_materials
    SET is_active = FALSE, archived_at = NOW()
    WHERE id = p_material_id AND business_id = p_business_id;
    RETURN 'archived';
  END IF;

  DELETE FROM public.raw_materials
  WHERE id = p_material_id AND business_id = p_business_id;
  RETURN 'deleted';
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Function grants: authenticated only (never anon/public)
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.create_raw_material(UUID, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_raw_material(UUID, UUID, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_stock_movement(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_raw_material(UUID, UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_raw_material(UUID, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_raw_material(UUID, UUID, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_stock_movement(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_raw_material(UUID, UUID) TO authenticated;
