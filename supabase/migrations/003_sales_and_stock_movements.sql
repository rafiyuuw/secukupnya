-- ============================================================================
-- Migration 003: Sales & Stock Movements
-- Secukupnya MVP Schema
-- Tables: sales, sale_items, stock_movements
-- ============================================================================

-- ----------------------------------------------------------------------------
-- G. sales
-- Stores sales transaction headers
-- ----------------------------------------------------------------------------
CREATE TABLE public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  payment_method TEXT,
  notes TEXT,
  sold_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sales_business_id ON public.sales(business_id);
CREATE INDEX idx_sales_business_sold_at ON public.sales(business_id, sold_at DESC);

-- ----------------------------------------------------------------------------
-- H. sale_items
-- Stores line items per sale with price snapshot (unit_price & subtotal)
-- so future product price changes do not alter historical transactions.
-- ----------------------------------------------------------------------------
CREATE TABLE public.sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  subtotal NUMERIC(14, 2) NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sale_items_sale_id ON public.sale_items(sale_id);
CREATE INDEX idx_sale_items_product_id ON public.sale_items(product_id);

-- ----------------------------------------------------------------------------
-- I. stock_movements
-- Immutable audit trail of every raw material stock change.
-- quantity is always positive; direction is determined by movement_type.
-- ----------------------------------------------------------------------------
CREATE TABLE public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  raw_material_id UUID NOT NULL REFERENCES public.raw_materials(id) ON DELETE RESTRICT,
  movement_type TEXT NOT NULL
    CHECK (movement_type IN ('purchase', 'usage', 'adjustment', 'waste')),
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  notes TEXT,
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX idx_stock_movements_business_id ON public.stock_movements(business_id);
CREATE INDEX idx_stock_movements_raw_material_id ON public.stock_movements(raw_material_id);
CREATE INDEX idx_stock_movements_business_created_at ON public.stock_movements(business_id, created_at DESC);
CREATE INDEX idx_stock_movements_reference_id ON public.stock_movements(reference_id) WHERE reference_id IS NOT NULL;
