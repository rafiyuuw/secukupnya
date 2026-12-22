  -- ============================================================================
  -- Migration 002: Inventory & Recipes
  -- Secukupnya MVP Schema
  -- Tables: raw_materials, products, recipes, recipe_ingredients
  -- ============================================================================

  -- ----------------------------------------------------------------------------
  -- C. raw_materials
  -- Stores raw ingredients used in recipes and tracked in inventory
  -- ----------------------------------------------------------------------------
  CREATE TABLE public.raw_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT,
    quantity NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    unit TEXT NOT NULL CHECK (unit IN ('kg', 'gram', 'liter', 'ml', 'pcs', 'ikat')),
    minimum_stock NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0),
    purchase_price NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, name)
  );

  CREATE INDEX idx_raw_materials_business_id ON public.raw_materials(business_id);
  CREATE INDEX idx_raw_materials_business_name ON public.raw_materials(business_id, name);
  CREATE INDEX idx_raw_materials_business_category ON public.raw_materials(business_id, category);

  CREATE TRIGGER trg_raw_materials_updated_at
    BEFORE UPDATE ON public.raw_materials
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

  -- ----------------------------------------------------------------------------
  -- D. products
  -- Stores menu items / products sold by the business
  -- ----------------------------------------------------------------------------
  CREATE TABLE public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    selling_price NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, name)
  );

  CREATE INDEX idx_products_business_id ON public.products(business_id);
  CREATE INDEX idx_products_business_active ON public.products(business_id, is_active);

  CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

  -- ----------------------------------------------------------------------------
  -- E. recipes
  -- Stores recipe metadata for a product.
  -- MVP rule: at most ONE active recipe per product.
  -- ----------------------------------------------------------------------------
  CREATE TABLE public.recipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    description TEXT,
    servings NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (servings > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE INDEX idx_recipes_business_id ON public.recipes(business_id);
  CREATE INDEX idx_recipes_product_id ON public.recipes(product_id);

  -- Enforce max 1 active recipe per product
  CREATE UNIQUE INDEX uq_recipes_one_active_per_product
    ON public.recipes(product_id)
    WHERE is_active = TRUE;

  CREATE TRIGGER trg_recipes_updated_at
    BEFORE UPDATE ON public.recipes
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

  -- ----------------------------------------------------------------------------
  -- F. recipe_ingredients
  -- Bill of Materials (BOM): links recipes to raw materials.
  -- Note: quantity_required is NULLABLE so unknown/unconfirmed amounts
  -- are never fabricated. Unit must be explicitly stored (no silent conversion).
  -- ----------------------------------------------------------------------------
  CREATE TABLE public.recipe_ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
    raw_material_id UUID NOT NULL REFERENCES public.raw_materials(id) ON DELETE RESTRICT,
    quantity_required NUMERIC(12, 3) CHECK (quantity_required IS NULL OR quantity_required > 0),
    unit TEXT NOT NULL CHECK (unit IN ('kg', 'gram', 'liter', 'ml', 'pcs', 'ikat')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (recipe_id, raw_material_id)
  );

  CREATE INDEX idx_recipe_ingredients_recipe_id ON public.recipe_ingredients(recipe_id);
  CREATE INDEX idx_recipe_ingredients_raw_material_id ON public.recipe_ingredients(raw_material_id);
