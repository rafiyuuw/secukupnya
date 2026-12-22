-- ============================================================================
-- Migration 006: Atomic Sales Recording RPC
-- Secukupnya MVP Schema
--
-- Records a sale transaction atomically:
-- 1. Verifies caller is a member of the business (RLS-safe).
-- 2. Inserts sales header and sale_items with unit_price snapshot from products.
-- 3. Looks up each product's active recipe and deducts raw_materials.quantity
--    ONLY when recipe_ingredients.quantity_required IS NOT NULL and units match.
-- 4. Logs every stock deduction in stock_movements (movement_type = 'usage').
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_sale(
  p_business_id UUID,
  p_items JSONB,          -- e.g. [{"product_id": "uuid", "quantity": 2}]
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
  -- 1. Authorization check
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a member of business %', p_business_id;
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Sale must contain at least one item';
  END IF;

  -- 2. Create sales header (total_amount will be updated after items loop)
  INSERT INTO public.sales (business_id, total_amount, payment_method, notes)
  VALUES (p_business_id, 0, p_payment_method, p_notes)
  RETURNING id INTO v_sale_id;

  -- 3. Process each item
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

    -- Insert line item with price snapshot
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal)
    VALUES (v_sale_id, v_product.id, v_qty, v_product.selling_price, v_subtotal);

    -- Check for active recipe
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
        -- Never perform silent unit conversion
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
          business_id, raw_material_id, movement_type, quantity, notes, reference_id, created_by
        )
        VALUES (
          p_business_id,
          v_ing.raw_material_id,
          'usage',
          v_deduct,
          'Auto-deduct from sale of ' || v_qty || 'x ' || v_product.name,
          v_sale_id,
          auth.uid()
        );
      END LOOP;
    END IF;
  END LOOP;

  -- 4. Update final total_amount
  UPDATE public.sales
  SET total_amount = v_total
  WHERE id = v_sale_id;

  RETURN v_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale(UUID, JSONB, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_sale(UUID, JSONB, TEXT, TEXT) TO authenticated;
