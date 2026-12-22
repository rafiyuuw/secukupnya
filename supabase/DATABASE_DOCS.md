# Secukupnya — Database Documentation (MVP)

Dokumentasi schema PostgreSQL / Supabase untuk **Secukupnya** ("Masak secukupnya, bukan sebanyak-banyaknya.").

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    businesses ||--o{ business_members : "has"
    businesses ||--o{ raw_materials : "owns"
    businesses ||--o{ products : "sells"
    businesses ||--o{ recipes : "owns"
    businesses ||--o{ sales : "records"
    businesses ||--o{ stock_movements : "tracks"
    businesses ||--o{ agent_plans : "generates"
    businesses ||--o{ agent_actions : "logs"

    products ||--o{ recipes : "has (max 1 active)"
    recipes ||--o{ recipe_ingredients : "contains"
    raw_materials ||--o{ recipe_ingredients : "used in"

    sales ||--o{ sale_items : "contains"
    products ||--o{ sale_items : "sold as"
    raw_materials ||--o{ stock_movements : "changes"

    agent_plans ||--o{ agent_actions : "proposes"
```

## 2. Daftar Tabel & Fungsi

| Tabel | Fungsi | Kolom Penting |
|---|---|---|
| `businesses` | Data profil usaha UMKM (root multi-tenant) | `id`, `name`, `business_type`, `address`, `owner_id` |
| `business_members` | Keanggotaan user dalam usaha + role | `business_id`, `user_id`, `role` (`owner`, `admin`, `staff`) — UNIQUE `(business_id, user_id)` |
| `raw_materials` | Master & stok bahan baku | `quantity` (`>= 0`), `unit`, `minimum_stock`, `purchase_price` (`>= 0`), `is_active`, `archived_at` |
| `products` | Menu/produk yang dijual | `selling_price` (`>= 0`), `is_active` |
| `recipes` | Metadata resep untuk 1 produk | `product_id`, `servings` (`> 0`), `is_active` — partial unique index: maks 1 aktif per produk |
| `recipe_ingredients` | Komposisi bahan (BOM) untuk resep | `quantity_required` (nullable agar tidak mengarang angka), `unit` |
| `sales` | Header transaksi penjualan | `total_amount` (`>= 0`), `payment_method`, `sold_at` |
| `sale_items` | Detail item transaksi (snapshot harga) | `quantity` (`> 0`), `unit_price`, `subtotal` |
| `stock_movements` | Audit trail setiap perubahan stok | `movement_type` (`purchase`, `usage`, `adjustment`, `waste`), `direction` (`in`, `out`), `quantity` (`> 0`), `reference_id`, `created_by` |
| `agent_plans` | Rencana produksi & belanja dari AI Agent | `plan_date`, `status` (`draft`, `pending_approval`, `approved`, `rejected`, `completed`), `production_plan` (JSONB), `shopping_plan` (JSONB) |
| `agent_actions` | Antrian persetujuan & log aksi AI Agent | `action_type`, `payload` (JSONB), `status` (`pending`, `approved`, `rejected`, `executed`, `failed`), `approved_by`, `approved_at`, `executed_at` |

## 3. File Migration

Jalankan **berurutan** dari 001 sampai 008:

1. `supabase/migrations/001_core_businesses.sql`
2. `supabase/migrations/002_inventory_and_recipes.sql`
3. `supabase/migrations/003_sales_and_stock_movements.sql`
4. `supabase/migrations/004_agent_tables.sql`
5. `supabase/migrations/005_rls_and_helpers.sql`
6. `supabase/migrations/006_record_sale_rpc.sql`
7. `supabase/migrations/007_raw_materials_sync.sql` (sinkronisasi `raw_materials` dan RPC pembuatan bahan)
8. `supabase/migrations/008_stock_crud_rpc.sql` (additive: arsip bahan, arah pergerakan stok, RPC CRUD stok)

### Catatan Migration 007 (Stock CRUD)

- `raw_materials` mendapat kolom `is_active` dan `archived_at` (soft delete).
- `stock_movements` mendapat kolom `direction` (`in`/`out`) agar tipe `adjustment` bisa dibedakan naik/turun; `quantity` tetap positif.
- RPC atomik (SECURITY DEFINER, hanya untuk `authenticated`, dicek per `business_id` + role):
  - `create_raw_material(...)` — insert bahan + catat `purchase` bila stok awal > 0.
  - `update_raw_material(...)` — update bahan + catat `adjustment` bila jumlah stok berubah.
  - `apply_stock_movement(...)` — catat `purchase`/`usage`/`waste`/`adjustment` dan ubah stok dalam satu transaksi; menolak stok negatif.
  - `delete_raw_material(...)` — hapus permanen hanya jika belum ada histori dan belum dipakai resep; jika ada, bahan diarsipkan (`is_active = false`).

### Cara Menjalankan via Supabase Dashboard (Tanpa CLI)

1. Buka [supabase.com/dashboard](https://supabase.com/dashboard) → pilih project **Secukupnya**.
2. Masuk ke menu **SQL Editor** → **New query**.
3. Copy–paste isi `001_core_businesses.sql`, klik **Run**.
4. Ulangi untuk `002`, `003`, `004`, dan terakhir `005`.

### Cara Menjalankan Seed Data (Opsional — Development Saja)

1. Buat user dummy di **Authentication → Users** di Dashboard Supabase.
2. Copy **User UID**-nya.
3. Ganti `<YOUR_AUTH_USER_UUID>` di `supabase/seed.sql` dengan UID tersebut.
4. Jalankan isi `supabase/seed.sql` di **SQL Editor**.
5. **Jangan jalankan `seed.sql` di database production.**

## 4. Keamanan & RLS (Row Level Security)

Migration `005_rls_and_helpers.sql` sudah:
- Mengaktifkan RLS pada **seluruh 11 tabel**.
- Membuat helper function `SECURITY DEFINER`:
  - `public.is_business_member(target_business_id)`
  - `public.has_business_role(target_business_id, allowed_roles)`
  Keduanya mencegah *recursive RLS policy* saat mengecek tabel `business_members`.
- Menutup akses publik (`anon`) ke semua tabel bisnis.

### Cara Menguji RLS Policy

1. Buat 2 user di Supabase Auth: **User A** (owner Bisnis A) dan **User B** (owner Bisnis B).
2. Di SQL Editor, simulasi User A:
   ```sql
   SET LOCAL role = authenticated;
   SET LOCAL request.jwt.claims = '{"sub": "<USER_A_UUID>"}';
   SELECT * FROM public.businesses; -- Hanya Bisnis A yang muncul
   SELECT * FROM public.raw_materials; -- Hanya bahan Bisnis A yang muncul
   ```
3. Coba query sebagai `anon`:
   ```sql
   SET LOCAL role = anon;
   SELECT * FROM public.businesses; -- Harus mengembalikan 0 baris / permission denied
   ```

## 5. Cara Menghubungkan ke Next.js

Project sudah memiliki helper Supabase SSR (JavaScript) di:
- `src/utils/supabase/server.js` — untuk Server Component & Route Handler
- `src/utils/supabase/client.js` — untuk Client Component (`'use client'`)
- `src/utils/supabase/middleware.js` — untuk refresh session di middleware

Contoh query di Server Component:
```js
import { createClient } from '@/utils/supabase/server';
import { cookies } from 'next/headers';

export default async function Page() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data: materials } = await supabase.from('raw_materials').select('*');
  return <pre>{JSON.stringify(materials, null, 2)}</pre>;
}
```
