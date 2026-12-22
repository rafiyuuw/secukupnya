# Akun Demo untuk Juri — Secukupnya

> **Status saat ini: BELUM DIBUAT.** Akun demo memerlukan akses ke Dashboard
> Supabase (atau `service_role` key di sisi server) yang tidak tersedia di
> lingkungan pengembangan ini. Tidak ada password yang di-hardcode di repo.
> Isi bagian "Kredensial Demo" di dokumen ini **setelah** akun benar-benar
> dibuat dan berhasil login.

## Tujuan

Menyediakan akun demo terpisah untuk juri dengan data bisnis realistis
(bahan baku, resep, menu, penjualan, dan histori stok) yang terisolasi dari
data pengguna lain melalui RLS berbasis `business_id`.

## Prasyarat

- Seluruh migration `supabase/migrations/001` s.d. `007` sudah dijalankan.
- Aplikasi sudah terhubung ke project Supabase yang sama
  (`NEXT_PUBLIC_SUPABASE_URL` + publishable/anon key).
- Email confirmation dimatikan atau user demo dibuat dengan opsi
  **Auto Confirm User**.

## Langkah Membuat Akun Demo (manual, satu kali)

1. Buka **Supabase Dashboard → Authentication → Users → Add user**.
2. Buat user baru dengan email khusus demo (contoh format:
   `demo+juri@domain-anda.com`) dan password kuat yang hanya dibagikan
   kepada juri. Jangan gunakan password yang sama dengan akun produksi.
3. Aktifkan **Auto Confirm User** agar bisa langsung login tanpa verifikasi
   email. Salin **User UID**.
4. Buka file `supabase/demo/seed_demo_account.sql`, ganti nilai
   `v_demo_email` dengan email user demo yang baru dibuat.
5. Jalankan file tersebut di **SQL Editor** Supabase (berjalan sebagai
   `postgres`, sehingga melewati RLS). Script akan membuat bisnis
   "Dapur Demo Secukupnya" beserta seluruh data demo dan otomatis
   menambahkan user demo sebagai `owner` di `business_members`.
6. Login ke aplikasi dengan email/password demo dan pastikan halaman
   Beranda, Stok, Resep, Penjualan, dan Pengaturan menampilkan data demo.
7. Isi bagian **Kredensial Demo** di bawah (jangan commit password ke repo
   publik; bagikan lewat kanal privat).

## Kredensial Demo

> Diisi setelah akun berhasil dibuat dan diuji login.

- Email: _belum diisi_
- Password: _belum diisi — bagikan lewat kanal privat, jangan disimpan di repo_
- Nama usaha: Dapur Demo Secukupnya
- Peran: `owner`

## Isolasi Data (RLS)

- Seluruh tabel bisnis sudah mengaktifkan RLS di `005_rls_and_helpers.sql`.
- Setiap baris data demo memiliki `business_id` milik bisnis demo.
- Policy RLS hanya mengizinkan `authenticated` yang menjadi anggota
  (`business_members`) bisnis tersebut untuk membaca/mengubah data.
- User demo hanya menjadi anggota bisnis demo, sehingga tidak dapat melihat
  atau mengubah data usaha pengguna lain.
- Script seed menolak berjalan bila user demo sudah memiliki usaha, sehingga
  tidak membuat data ganda.

### Verifikasi Cepat Isolasi (SQL Editor)

Ganti `<DEMO_USER_UUID>` dan `<USER_LAIN_UUID>` dengan UID nyata:

```sql
-- Simulasi user demo: hanya data bisnis demo yang terlihat
BEGIN;
SET LOCAL role = authenticated;
SET LOCAL request.jwt.claims = '{"sub": "<DEMO_USER_UUID>"}';
SELECT count(*) AS bahan_terlihat FROM public.raw_materials;
SELECT count(*) AS penjualan_terlihat FROM public.sales;
ROLLBACK;
```

Pastikan jumlah yang terlihat hanya milik bisnis demo, bukan total seluruh
database.

## Catatan Keamanan

- `service_role` key tidak boleh ditaruh di file ini, di kode frontend, atau
  di environment variable berawalan `NEXT_PUBLIC_`.
- Password demo tidak boleh ditulis di source code atau commit git.
- Migration `008` tidak diperlukan untuk demo; seed dijalankan manual dari
  folder `supabase/demo/`.
