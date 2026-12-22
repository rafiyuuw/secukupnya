-- ============================================================================
-- Migration 007: Sync raw_materials with Next.js API (/api/raw-materials)
-- Secukupnya MVP Schema
--
-- Fixes mismatch between 002_inventory_and_recipes.sql and API routes:
-- 1. Adds is_active column to raw_materials (used for soft-archive/delete).
-- 2. Adds create_raw_material() RPC used by POST /api/raw-materials.
-- ============================================================================

-- 1. Add is_active column (safe if already exists)
ALTER TABLE public.raw_materials
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_raw_materials_business_active
  ON public.raw_materials(business_id, is_active);

-- 2. RPC to create raw material and log initial stock movement atomically
CREATE OR REPLACE FUNCTION public.create_raw_material(
  p_business_id UUID,
  p_name TEXT,
  p_category TEXT DEFAULT NULL,
  p_quantity NUMERIC DEFAULT 0,
  p_unit TEXT DEFAULT 'pcs',
  p_minimum_stock NUMERIC DEFAULT 0,
  p_purchase_price NUMERIC DEFAULT 0
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_material_id UUID;
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Unauthorized: only owner or admin can add raw materials';
  END IF;

  INSERT INTO public.raw_materials (
    business_id,
    name,
    category,
    quantity,
    unit,
    minimum_stock,
    purchase_price,
    is_active
  )
  VALUES (
    p_business_id,
    TRIM(p_name),
    NULLIF(TRIM(COALESCE(p_category, '')), ''),
    COALESCE(p_quantity, 0),
    p_unit,
    COALESCE(p_minimum_stock, 0),
    COALESCE(p_purchase_price, 0),
    TRUE
  )
  RETURNING id INTO v_material_id;

  IF COALESCE(p_quantity, 0) > 0 THEN
    INSERT INTO public.stock_movements (
      business_id,
      raw_material_id,
      movement_type,
      quantity,
      notes,
      created_by
    )
    VALUES (
      p_business_id,
      v_material_id,
      'purchase',
      p_quantity,
      'Stok awal bahan baku',
      auth.uid()
    );
  END IF;

  RETURN v_material_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_raw_material(UUID, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_raw_material(UUID, TEXT, TEXT, NUMERIC, TEXT, NUMERIC, NUMERIC) TO authenticated;
