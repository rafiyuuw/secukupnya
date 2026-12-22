-- ============================================================================
-- OPTIONAL DEVELOPMENT / DEMO SEED DATA (Synced with src/data/mockData.js)
-- Secukupnya MVP Schema
--
-- WARNING:
--   DO NOT run this file in production!
--   Replace <YOUR_AUTH_USER_UUID> with a real user UUID from auth.users
--   (created via Supabase Auth Dashboard or signup) before running.
-- ============================================================================

DO $$
DECLARE
  v_owner_id UUID := '72a73f55-a1c5-4cc5-88f0-5196775f9469'; -- <-- REPLACE BEFORE RUNNING
  v_business_id UUID;

  -- Raw materials (synced with src/data/mockData.js)
  v_beras UUID;
  v_ayam UUID;
  v_cabai UUID;
  v_minyak UUID;
  v_telur UUID;
  v_bawang_putih UUID;
  v_bawang_merah UUID;
  v_tepung UUID;
  v_mie UUID;
  v_teh UUID;

  -- Products
  v_ayam_geprek UUID;
  v_nasi_goreng UUID;
  v_mie_goreng UUID;
  v_es_teh UUID;

  -- Recipes
  v_recipe_geprek UUID;
  v_recipe_nasgor UUID;
  v_recipe_miegor UUID;
  v_recipe_esteh UUID;

  -- Sample sale
  v_sale_id UUID;
BEGIN
  -- 1. Business (trigger automatically inserts owner into business_members)
  INSERT INTO public.businesses (name, business_type, address, owner_id)
  VALUES ('Warung Secukupnya Demo', 'Warung Makan', 'Jakarta Selatan', v_owner_id)
  RETURNING id INTO v_business_id;

  -- 2. Raw Materials (10 items synced with INITIAL_INGREDIENTS in mockData.js)
  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Beras Pandan Wangi', 'Bahan Pokok', 18, 'kg', 10, 14500) RETURNING id INTO v_beras;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Ayam Potong Segar', 'Protein', 2.5, 'kg', 5, 36000) RETURNING id INTO v_ayam;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Cabai Merah Keriting', 'Bumbu & Minyak', 0.8, 'kg', 1.5, 48000) RETURNING id INTO v_cabai;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Minyak Goreng', 'Bumbu & Minyak', 6.5, 'liter', 4, 17500) RETURNING id INTO v_minyak;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Telur Ayam Negeri', 'Protein', 4.2, 'kg', 3, 28000) RETURNING id INTO v_telur;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Bawang Putih', 'Bumbu & Minyak', 1.2, 'kg', 1, 38000) RETURNING id INTO v_bawang_putih;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Bawang Merah', 'Bumbu & Minyak', 0, 'kg', 1, 42000) RETURNING id INTO v_bawang_merah;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Tepung Terigu Serbaguna', 'Bahan Pokok', 5, 'kg', 2, 12000) RETURNING id INTO v_tepung;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Mie Kuning Basah', 'Bahan Pokok', 3.5, 'kg', 2, 14000) RETURNING id INTO v_mie;

  INSERT INTO public.raw_materials (business_id, name, category, quantity, unit, minimum_stock, purchase_price)
  VALUES (v_business_id, 'Teh Melati & Gula Pasir', 'Minuman', 28, 'pcs', 15, 1200) RETURNING id INTO v_teh;

  -- 3. Products
  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Ayam Geprek', 'Ayam goreng crispy dengan sambal geprek', 18000, TRUE) RETURNING id INTO v_ayam_geprek;

  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Nasi Goreng', 'Nasi goreng kampung dengan telur', 16000, TRUE) RETURNING id INTO v_nasi_goreng;

  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Mie Goreng', 'Mie goreng tek-tek dengan telur', 15000, TRUE) RETURNING id INTO v_mie_goreng;

  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Es Teh Manis', 'Teh manis dingin segar', 5000, TRUE) RETURNING id INTO v_es_teh;

  -- 4. Recipes (1 active recipe per product, servings = 1)
  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_ayam_geprek, 'Resep standar 1 porsi Ayam Geprek', 1, TRUE) RETURNING id INTO v_recipe_geprek;

  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_nasi_goreng, 'Resep standar 1 porsi Nasi Goreng', 1, TRUE) RETURNING id INTO v_recipe_nasgor;

  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_mie_goreng, 'Resep standar 1 porsi Mie Goreng', 1, TRUE) RETURNING id INTO v_recipe_miegor;

  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_es_teh, 'Resep standar 1 gelas Es Teh Manis', 1, TRUE) RETURNING id INTO v_recipe_esteh;

  -- 5. Recipe Ingredients (quantity_required left NULL where not confirmed)
  INSERT INTO public.recipe_ingredients (recipe_id, raw_material_id, quantity_required, unit) VALUES
    (v_recipe_geprek, v_ayam, NULL, 'kg'),
    (v_recipe_geprek, v_cabai, NULL, 'kg'),
    (v_recipe_geprek, v_minyak, NULL, 'liter'),
    (v_recipe_geprek, v_bawang_putih, NULL, 'kg'),
    (v_recipe_geprek, v_tepung, NULL, 'kg'),
    (v_recipe_nasgor, v_beras, NULL, 'kg'),
    (v_recipe_nasgor, v_telur, NULL, 'kg'),
    (v_recipe_nasgor, v_bawang_merah, NULL, 'kg'),
    (v_recipe_nasgor, v_bawang_putih, NULL, 'kg'),
    (v_recipe_miegor, v_mie, NULL, 'kg'),
    (v_recipe_miegor, v_telur, NULL, 'kg'),
    (v_recipe_miegor, v_bawang_merah, NULL, 'kg'),
    (v_recipe_miegor, v_bawang_putih, NULL, 'kg'),
    (v_recipe_esteh, v_teh, 1, 'pcs');

  -- 6. Sample Sale (with price snapshot)
  INSERT INTO public.sales (business_id, total_amount, payment_method, notes)
  VALUES (v_business_id, 41000, 'qris', 'Sample demo order')
  RETURNING id INTO v_sale_id;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_id, v_ayam_geprek, 2, 18000, 36000),
    (v_sale_id, v_es_teh, 1, 5000, 5000);

  -- 7. Sample Initial Stock Movement
  INSERT INTO public.stock_movements (business_id, raw_material_id, movement_type, quantity, notes, created_by)
  VALUES (v_business_id, v_beras, 'purchase', 18, 'Stok awal demo', v_owner_id);
END $$;
