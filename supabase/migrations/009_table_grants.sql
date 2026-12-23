-- 1. Amankan anon: cabut semua hak pada 11 tabel data bisnis privat
REVOKE ALL ON TABLE
  public.businesses,
  public.business_members,
  public.raw_materials,
  public.products,
  public.recipes,
  public.recipe_ingredients,
  public.sales,
  public.sale_items,
  public.stock_movements,
  public.agent_plans,
  public.agent_actions
FROM anon;

-- 2. Cabut hak berbahaya (TRUNCATE melewati RLS) dari authenticated
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.businesses,
  public.business_members,
  public.raw_materials,
  public.products,
  public.recipes,
  public.recipe_ingredients,
  public.sales,
  public.sale_items,
  public.stock_movements,
  public.agent_plans,
  public.agent_actions
FROM authenticated;

-- 3. Beri hak akses minimal ke authenticated (keamanan baris tetap dijaga RLS)
GRANT SELECT, INSERT, UPDATE ON TABLE public.businesses TO authenticated;
GRANT SELECT ON TABLE public.business_members TO authenticated;

GRANT SELECT ON TABLE public.raw_materials TO authenticated;
GRANT SELECT ON TABLE public.stock_movements TO authenticated;
GRANT SELECT ON TABLE public.sales TO authenticated;
GRANT SELECT ON TABLE public.sale_items TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recipes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recipe_ingredients TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.agent_plans TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.agent_actions TO authenticated;