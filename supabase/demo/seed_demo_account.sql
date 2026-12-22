-- ============================================================================
-- DEMO ACCOUNT SEED - Secukupnya
-- ============================================================================
-- Jalankan HANYA setelah akun demo dibuat manual di Supabase Auth Dashboard.
-- Jangan pernah menaruh password atau service_role key di file ini.
--
-- Langkah:
--   1. Buat user demo di Dashboard Supabase: Authentication -> Users -> Add user
--      (centang "Auto Confirm User" agar bisa langsung login).
--   2. Ganti nilai v_demo_email di bawah dengan email user demo tersebut.
--   3. Jalankan file ini di SQL Editor (berjalan sebagai postgres, melewati RLS).
--   4. Login ke aplikasi memakai akun demo tersebut.
--
-- Script akan menolak berjalan bila user belum ada atau sudah memiliki usaha,
-- sehingga aman dari seed ganda.
-- ============================================================================

DO $$
DECLARE
  v_demo_email TEXT := 'GANTI_DENGAN_EMAIL_DEMO';
  v_owner_id UUID;
  v_business_id UUID;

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
  v_gula UUID;
  v_kecap UUID;

  v_prod_geprek UUID;
  v_prod_nasgor UUID;
  v_prod_miegor UUID;
  v_prod_ayambakar UUID;
  v_prod_esteh UUID;

  v_rec_geprek UUID;
  v_rec_nasgor UUID;
  v_rec_miegor UUID;
  v_rec_ayambakar UUID;
  v_rec_esteh UUID;

  v_sale_1 UUID;
  v_sale_2 UUID;
  v_sale_3 UUID;
  v_sale_4 UUID;
  v_sale_5 UUID;
  v_sale_6 UUID;
  v_sale_7 UUID;
BEGIN
  -- Resolve user demo dari auth.users
  SELECT id INTO v_owner_id
  FROM auth.users
  WHERE lower(email) = lower(v_demo_email)
  LIMIT 1;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'User demo dengan email % belum ada di auth.users. Buat dulu di Dashboard Supabase.', v_demo_email;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.business_members WHERE user_id = v_owner_id
  ) THEN
    RAISE EXCEPTION 'User demo % sudah memiliki usaha. Gunakan akun demo baru atau hapus data usahanya terlebih dahulu.', v_demo_email;
  END IF;

  -- 1. Bisnis demo (trigger otomatis menambahkan owner ke business_members)
  INSERT INTO public.businesses (name, business_type, address, owner_id)
  VALUES (
    'Dapur Demo Secukupnya',
    'Warung Makan',
    'Jl. Contoh Demo No. 10, Bandung',
    v_owner_id
  )
  RETURNING id INTO v_business_id;

  -- 2. Bahan baku
  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Beras Pandan Wangi', 'Bahan Pokok', 18, 'kg', 10, 14500, TRUE)
  RETURNING id INTO v_beras;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Ayam Potong Segar', 'Protein', 2.5, 'kg', 5, 36000, TRUE)
  RETURNING id INTO v_ayam;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Cabai Merah Keriting', 'Bumbu & Minyak', 0.8, 'kg', 1.5, 48000, TRUE)
  RETURNING id INTO v_cabai;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Minyak Goreng', 'Bumbu & Minyak', 6.5, 'liter', 4, 17500, TRUE)
  RETURNING id INTO v_minyak;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Telur Ayam Negeri', 'Protein', 4.2, 'kg', 3, 28000, TRUE)
  RETURNING id INTO v_telur;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Bawang Putih', 'Bumbu & Minyak', 1.2, 'kg', 1, 38000, TRUE)
  RETURNING id INTO v_bawang_putih;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Bawang Merah', 'Bumbu & Minyak', 0.4, 'kg', 1, 42000, TRUE)
  RETURNING id INTO v_bawang_merah;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Tepung Terigu Serbaguna', 'Bahan Pokok', 5, 'kg', 2, 12000, TRUE)
  RETURNING id INTO v_tepung;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Mie Kuning Basah', 'Bahan Pokok', 3.5, 'kg', 2, 14000, TRUE)
  RETURNING id INTO v_mie;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Teh Melati', 'Minuman', 28, 'pcs', 15, 1200, TRUE)
  RETURNING id INTO v_teh;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Gula Pasir', 'Bahan Pokok', 4, 'kg', 2, 16000, TRUE)
  RETURNING id INTO v_gula;

  INSERT INTO public.raw_materials
    (business_id, name, category, quantity, unit, minimum_stock, purchase_price, is_active)
  VALUES
    (v_business_id, 'Kecap Manis', 'Bumbu & Minyak', 1.8, 'liter', 1, 22000, TRUE)
  RETURNING id INTO v_kecap;

  -- 3. Produk / menu
  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Ayam Geprek Sambal Bawang', 'Ayam goreng tepung renyah digeprek dengan sambal bawang segar dan nasi hangat.', 18000, TRUE)
  RETURNING id INTO v_prod_geprek;

  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Nasi Goreng Kampung', 'Nasi goreng bumbu bawang merah putih, telur orak-arik, dan taburan bawang goreng.', 16000, TRUE)
  RETURNING id INTO v_prod_nasgor;

  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Mie Goreng Jawa', 'Mie kuning tumis kecap manis dengan telur, cabai, dan aroma bawang putih.', 15000, TRUE)
  RETURNING id INTO v_prod_miegor;

  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Ayam Bakar Kecap', 'Potongan ayam ungkep bumbu rempah dibakar dengan olesan kecap manis dan nasi.', 20000, TRUE)
  RETURNING id INTO v_prod_ayambakar;

  INSERT INTO public.products (business_id, name, description, selling_price, is_active)
  VALUES (v_business_id, 'Es Teh Manis', 'Teh melati seduh segar disajikan dingin dengan gula pasir murni.', 5000, TRUE)
  RETURNING id INTO v_prod_esteh;

  -- 4. Resep (1 resep aktif per produk, servings = 1 porsi)
  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_prod_geprek, 'Resep standar 1 porsi Ayam Geprek Sambal Bawang', 1, TRUE)
  RETURNING id INTO v_rec_geprek;

  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_prod_nasgor, 'Resep standar 1 porsi Nasi Goreng Kampung', 1, TRUE)
  RETURNING id INTO v_rec_nasgor;

  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_prod_miegor, 'Resep standar 1 porsi Mie Goreng Jawa', 1, TRUE)
  RETURNING id INTO v_rec_miegor;

  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_prod_ayambakar, 'Resep standar 1 porsi Ayam Bakar Kecap', 1, TRUE)
  RETURNING id INTO v_rec_ayambakar;

  INSERT INTO public.recipes (business_id, product_id, description, servings, is_active)
  VALUES (v_business_id, v_prod_esteh, 'Resep standar 1 gelas Es Teh Manis', 1, TRUE)
  RETURNING id INTO v_rec_esteh;

  -- 5. Komposisi resep (satuan sama persis dengan satuan bahan baku)
  INSERT INTO public.recipe_ingredients (recipe_id, raw_material_id, quantity_required, unit) VALUES
    (v_rec_geprek, v_ayam, 0.18, 'kg'),
    (v_rec_geprek, v_beras, 0.15, 'kg'),
    (v_rec_geprek, v_tepung, 0.05, 'kg'),
    (v_rec_geprek, v_cabai, 0.03, 'kg'),
    (v_rec_geprek, v_bawang_putih, 0.015, 'kg'),
    (v_rec_geprek, v_minyak, 0.04, 'liter');

  INSERT INTO public.recipe_ingredients (recipe_id, raw_material_id, quantity_required, unit) VALUES
    (v_rec_nasgor, v_beras, 0.18, 'kg'),
    (v_rec_nasgor, v_telur, 0.06, 'kg'),
    (v_rec_nasgor, v_bawang_merah, 0.02, 'kg'),
    (v_rec_nasgor, v_bawang_putih, 0.015, 'kg'),
    (v_rec_nasgor, v_cabai, 0.015, 'kg'),
    (v_rec_nasgor, v_minyak, 0.03, 'liter'),
    (v_rec_nasgor, v_kecap, 0.01, 'liter');

  INSERT INTO public.recipe_ingredients (recipe_id, raw_material_id, quantity_required, unit) VALUES
    (v_rec_miegor, v_mie, 0.16, 'kg'),
    (v_rec_miegor, v_telur, 0.06, 'kg'),
    (v_rec_miegor, v_bawang_putih, 0.015, 'kg'),
    (v_rec_miegor, v_cabai, 0.015, 'kg'),
    (v_rec_miegor, v_minyak, 0.03, 'liter'),
    (v_rec_miegor, v_kecap, 0.01, 'liter');

  INSERT INTO public.recipe_ingredients (recipe_id, raw_material_id, quantity_required, unit) VALUES
    (v_rec_ayambakar, v_ayam, 0.2, 'kg'),
    (v_rec_ayambakar, v_beras, 0.15, 'kg'),
    (v_rec_ayambakar, v_bawang_merah, 0.02, 'kg'),
    (v_rec_ayambakar, v_bawang_putih, 0.015, 'kg'),
    (v_rec_ayambakar, v_minyak, 0.02, 'liter'),
    (v_rec_ayambakar, v_kecap, 0.02, 'liter');

  INSERT INTO public.recipe_ingredients (recipe_id, raw_material_id, quantity_required, unit) VALUES
    (v_rec_esteh, v_teh, 1, 'pcs'),
    (v_rec_esteh, v_gula, 0.02, 'kg');

  -- 6. Riwayat penjualan 7 hari terakhir
  INSERT INTO public.sales (business_id, total_amount, payment_method, notes, sold_at)
  VALUES (v_business_id, 41000, 'cash', 'Pembeli sore', NOW() - INTERVAL '6 days')
  RETURNING id INTO v_sale_1;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_1, v_prod_geprek, 2, 18000, 36000),
    (v_sale_1, v_prod_esteh, 1, 5000, 5000);

  INSERT INTO public.sales (business_id, total_amount, payment_method, notes, sold_at)
  VALUES (v_business_id, 58000, 'qris', 'Pesanan sarapan kantor', NOW() - INTERVAL '5 days')
  RETURNING id INTO v_sale_2;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_2, v_prod_nasgor, 3, 16000, 48000),
    (v_sale_2, v_prod_esteh, 2, 5000, 10000);

  INSERT INTO public.sales (business_id, total_amount, payment_method, notes, sold_at)
  VALUES (v_business_id, 58000, 'cash', 'Makan siang', NOW() - INTERVAL '4 days')
  RETURNING id INTO v_sale_3;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_3, v_prod_miegor, 2, 15000, 30000),
    (v_sale_3, v_prod_geprek, 1, 18000, 18000),
    (v_sale_3, v_prod_esteh, 2, 5000, 10000);

  INSERT INTO public.sales (business_id, total_amount, payment_method, notes, sold_at)
  VALUES (v_business_id, 107000, 'qris', 'Rombongan keluarga', NOW() - INTERVAL '3 days')
  RETURNING id INTO v_sale_4;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_4, v_prod_ayambakar, 3, 20000, 60000),
    (v_sale_4, v_prod_nasgor, 2, 16000, 32000),
    (v_sale_4, v_prod_esteh, 3, 5000, 15000);

  INSERT INTO public.sales (business_id, total_amount, payment_method, notes, sold_at)
  VALUES (v_business_id, 82000, 'cash', 'Pesanan bungkus', NOW() - INTERVAL '2 days')
  RETURNING id INTO v_sale_5;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_5, v_prod_geprek, 4, 18000, 72000),
    (v_sale_5, v_prod_esteh, 2, 5000, 10000);

  INSERT INTO public.sales (business_id, total_amount, payment_method, notes, sold_at)
  VALUES (v_business_id, 118000, 'qris', 'Hari ramai', NOW() - INTERVAL '1 day')
  RETURNING id INTO v_sale_6;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_6, v_prod_geprek, 2, 18000, 36000),
    (v_sale_6, v_prod_nasgor, 2, 16000, 32000),
    (v_sale_6, v_prod_miegor, 2, 15000, 30000),
    (v_sale_6, v_prod_esteh, 4, 5000, 20000);

  INSERT INTO public.sales (business_id, total_amount, payment_method, notes, sold_at)
  VALUES (v_business_id, 23000, 'cash', 'Penjualan hari ini', NOW() - INTERVAL '2 hours')
  RETURNING id INTO v_sale_7;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES
    (v_sale_7, v_prod_geprek, 1, 18000, 18000),
    (v_sale_7, v_prod_esteh, 1, 5000, 5000);

  -- 7. Histori stok: pembelian, pemakaian, limbah, dan penyesuaian
  INSERT INTO public.stock_movements
    (business_id, raw_material_id, movement_type, direction, quantity, notes, created_at, created_by)
  VALUES
    (v_business_id, v_beras, 'purchase', 'in', 25, 'Belanja pasar mingguan', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_ayam, 'purchase', 'in', 8, 'Belanja ayam segar', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_cabai, 'purchase', 'in', 2, 'Belanja cabai', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_minyak, 'purchase', 'in', 10, 'Belanja minyak goreng', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_telur, 'purchase', 'in', 6, 'Belanja telur', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_bawang_putih, 'purchase', 'in', 2, 'Belanja bawang putih', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_bawang_merah, 'purchase', 'in', 2, 'Belanja bawang merah', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_tepung, 'purchase', 'in', 7, 'Belanja tepung terigu', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_mie, 'purchase', 'in', 6, 'Belanja mie kuning', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_teh, 'purchase', 'in', 40, 'Belanja teh melati', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_gula, 'purchase', 'in', 6, 'Belanja gula pasir', NOW() - INTERVAL '6 days', v_owner_id),
    (v_business_id, v_kecap, 'purchase', 'in', 3, 'Belanja kecap manis', NOW() - INTERVAL '6 days', v_owner_id),

    (v_business_id, v_ayam, 'usage', 'out', 1.1, 'Pemakaian produksi harian', NOW() - INTERVAL '5 days', v_owner_id),
    (v_business_id, v_beras, 'usage', 'out', 2.8, 'Pemakaian produksi harian', NOW() - INTERVAL '5 days', v_owner_id),
    (v_business_id, v_cabai, 'usage', 'out', 0.35, 'Pemakaian produksi harian', NOW() - INTERVAL '5 days', v_owner_id),
    (v_business_id, v_minyak, 'usage', 'out', 0.8, 'Pemakaian produksi harian', NOW() - INTERVAL '5 days', v_owner_id),
    (v_business_id, v_telur, 'usage', 'out', 0.7, 'Pemakaian produksi harian', NOW() - INTERVAL '5 days', v_owner_id),
    (v_business_id, v_mie, 'usage', 'out', 0.9, 'Pemakaian produksi harian', NOW() - INTERVAL '5 days', v_owner_id),
    (v_business_id, v_teh, 'usage', 'out', 12, 'Pemakaian minuman', NOW() - INTERVAL '5 days', v_owner_id),
    (v_business_id, v_gula, 'usage', 'out', 0.6, 'Pemakaian minuman', NOW() - INTERVAL '5 days', v_owner_id),

    (v_business_id, v_ayam, 'usage', 'out', 1.25, 'Pemakaian produksi harian', NOW() - INTERVAL '3 days', v_owner_id),
    (v_business_id, v_beras, 'usage', 'out', 3.1, 'Pemakaian produksi harian', NOW() - INTERVAL '3 days', v_owner_id),
    (v_business_id, v_cabai, 'usage', 'out', 0.4, 'Pemakaian produksi harian', NOW() - INTERVAL '3 days', v_owner_id),
    (v_business_id, v_kecap, 'usage', 'out', 0.25, 'Pemakaian bumbu', NOW() - INTERVAL '3 days', v_owner_id),
    (v_business_id, v_tepung, 'usage', 'out', 0.9, 'Pemakaian adonan', NOW() - INTERVAL '3 days', v_owner_id),
    (v_business_id, v_bawang_putih, 'usage', 'out', 0.35, 'Pemakaian bumbu', NOW() - INTERVAL '3 days', v_owner_id),

    (v_business_id, v_cabai, 'waste', 'out', 0.12, 'Cabai layu dibuang', NOW() - INTERVAL '2 days', v_owner_id),
    (v_business_id, v_bawang_merah, 'waste', 'out', 0.08, 'Bawang merah rusak', NOW() - INTERVAL '2 days', v_owner_id),

    (v_business_id, v_minyak, 'adjustment', 'out', 0.5, 'Selisih stock opname', NOW() - INTERVAL '1 day', v_owner_id),
    (v_business_id, v_beras, 'adjustment', 'in', 0.5, 'Koreksi timbangan', NOW() - INTERVAL '1 day', v_owner_id);
END $$;
