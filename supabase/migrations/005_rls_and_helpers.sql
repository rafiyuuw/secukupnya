-- ============================================================================
-- Migration 005: Row Level Security (RLS) & Helper Functions
-- Secukupnya MVP Schema
--
-- Design goals:
-- 1. Strict multi-tenant isolation by business_id.
-- 2. Non-recursive policies using SECURITY DEFINER helper functions.
-- 3. Role-based permissions:
--    - owner: full control over business, members, data, and AI approvals
--    - admin: manage operational data, members (non-owner), and AI approvals
--    - staff: read business data, record sales/stock movements, view AI plans
-- 4. Zero public/anon access to business data.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper Functions (SECURITY DEFINER to avoid recursive RLS on business_members)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_business_member(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members
    WHERE business_id = target_business_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_business_role(
  target_business_id UUID,
  allowed_roles TEXT[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members
    WHERE business_id = target_business_id
      AND user_id = auth.uid()
      AND role = ANY(allowed_roles)
  );
$$;

-- Restrict direct execution of helper functions to authenticated users
REVOKE ALL ON FUNCTION public.is_business_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_business_member(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.has_business_role(UUID, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_business_role(UUID, TEXT[]) TO authenticated;

-- ----------------------------------------------------------------------------
-- Enable RLS on ALL tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_actions ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- A. businesses
-- ----------------------------------------------------------------------------
CREATE POLICY "businesses_select_member"
  ON public.businesses FOR SELECT
  TO authenticated
  USING (public.is_business_member(id));

CREATE POLICY "businesses_insert_owner"
  ON public.businesses FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "businesses_update_owner_admin"
  ON public.businesses FOR UPDATE
  TO authenticated
  USING (public.has_business_role(id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(id, ARRAY['owner', 'admin']));

CREATE POLICY "businesses_delete_owner"
  ON public.businesses FOR DELETE
  TO authenticated
  USING (public.has_business_role(id, ARRAY['owner']));

-- ----------------------------------------------------------------------------
-- B. business_members
-- ----------------------------------------------------------------------------
CREATE POLICY "business_members_select_member"
  ON public.business_members FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "business_members_insert_owner_admin"
  ON public.business_members FOR INSERT
  TO authenticated
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "business_members_update_owner"
  ON public.business_members FOR UPDATE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner']));

CREATE POLICY "business_members_delete_owner_or_self"
  ON public.business_members FOR DELETE
  TO authenticated
  USING (
    public.has_business_role(business_id, ARRAY['owner'])
    OR user_id = auth.uid()
  );

-- ----------------------------------------------------------------------------
-- C. raw_materials
-- ----------------------------------------------------------------------------
CREATE POLICY "raw_materials_select_member"
  ON public.raw_materials FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "raw_materials_insert_owner_admin"
  ON public.raw_materials FOR INSERT
  TO authenticated
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "raw_materials_update_owner_admin"
  ON public.raw_materials FOR UPDATE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "raw_materials_delete_owner_admin"
  ON public.raw_materials FOR DELETE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']));

-- ----------------------------------------------------------------------------
-- D. products
-- ----------------------------------------------------------------------------
CREATE POLICY "products_select_member"
  ON public.products FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "products_insert_owner_admin"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "products_update_owner_admin"
  ON public.products FOR UPDATE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "products_delete_owner_admin"
  ON public.products FOR DELETE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']));

-- ----------------------------------------------------------------------------
-- E. recipes
-- ----------------------------------------------------------------------------
CREATE POLICY "recipes_select_member"
  ON public.recipes FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "recipes_insert_owner_admin"
  ON public.recipes FOR INSERT
  TO authenticated
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "recipes_update_owner_admin"
  ON public.recipes FOR UPDATE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "recipes_delete_owner_admin"
  ON public.recipes FOR DELETE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']));

-- ----------------------------------------------------------------------------
-- F. recipe_ingredients (scoped via parent recipes.business_id)
-- ----------------------------------------------------------------------------
CREATE POLICY "recipe_ingredients_select_member"
  ON public.recipe_ingredients FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id
        AND public.is_business_member(r.business_id)
    )
  );

CREATE POLICY "recipe_ingredients_insert_owner_admin"
  ON public.recipe_ingredients FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id
        AND public.has_business_role(r.business_id, ARRAY['owner', 'admin'])
    )
  );

CREATE POLICY "recipe_ingredients_update_owner_admin"
  ON public.recipe_ingredients FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id
        AND public.has_business_role(r.business_id, ARRAY['owner', 'admin'])
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id
        AND public.has_business_role(r.business_id, ARRAY['owner', 'admin'])
    )
  );

CREATE POLICY "recipe_ingredients_delete_owner_admin"
  ON public.recipe_ingredients FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id
        AND public.has_business_role(r.business_id, ARRAY['owner', 'admin'])
    )
  );

-- ----------------------------------------------------------------------------
-- G. sales (staff can view & insert; only owner/admin can update/delete)
-- ----------------------------------------------------------------------------
CREATE POLICY "sales_select_member"
  ON public.sales FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "sales_insert_member"
  ON public.sales FOR INSERT
  TO authenticated
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY "sales_update_owner_admin"
  ON public.sales FOR UPDATE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "sales_delete_owner_admin"
  ON public.sales FOR DELETE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']));

-- ----------------------------------------------------------------------------
-- H. sale_items (scoped via parent sales.business_id)
-- ----------------------------------------------------------------------------
CREATE POLICY "sale_items_select_member"
  ON public.sale_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sales s
      WHERE s.id = sale_id
        AND public.is_business_member(s.business_id)
    )
  );

CREATE POLICY "sale_items_insert_member"
  ON public.sale_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sales s
      WHERE s.id = sale_id
        AND public.is_business_member(s.business_id)
    )
  );

CREATE POLICY "sale_items_update_owner_admin"
  ON public.sale_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sales s
      WHERE s.id = sale_id
        AND public.has_business_role(s.business_id, ARRAY['owner', 'admin'])
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sales s
      WHERE s.id = sale_id
        AND public.has_business_role(s.business_id, ARRAY['owner', 'admin'])
    )
  );

CREATE POLICY "sale_items_delete_owner_admin"
  ON public.sale_items FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sales s
      WHERE s.id = sale_id
        AND public.has_business_role(s.business_id, ARRAY['owner', 'admin'])
    )
  );

-- ----------------------------------------------------------------------------
-- I. stock_movements (append-only for members; only owner/admin can delete)
-- ----------------------------------------------------------------------------
CREATE POLICY "stock_movements_select_member"
  ON public.stock_movements FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "stock_movements_insert_member"
  ON public.stock_movements FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_business_member(business_id)
    AND (created_by IS NULL OR created_by = auth.uid())
  );

CREATE POLICY "stock_movements_delete_owner_admin"
  ON public.stock_movements FOR DELETE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']));

-- ----------------------------------------------------------------------------
-- J. agent_plans (members can view; ONLY owner/admin can create/approve/update)
-- ----------------------------------------------------------------------------
CREATE POLICY "agent_plans_select_member"
  ON public.agent_plans FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "agent_plans_insert_owner_admin"
  ON public.agent_plans FOR INSERT
  TO authenticated
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "agent_plans_update_owner_admin"
  ON public.agent_plans FOR UPDATE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "agent_plans_delete_owner"
  ON public.agent_plans FOR DELETE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner']));

-- ----------------------------------------------------------------------------
-- K. agent_actions (members can view; ONLY owner/admin can approve/update)
-- ----------------------------------------------------------------------------
CREATE POLICY "agent_actions_select_member"
  ON public.agent_actions FOR SELECT
  TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY "agent_actions_insert_owner_admin"
  ON public.agent_actions FOR INSERT
  TO authenticated
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "agent_actions_update_owner_admin"
  ON public.agent_actions FOR UPDATE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

CREATE POLICY "agent_actions_delete_owner"
  ON public.agent_actions FOR DELETE
  TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner']));
