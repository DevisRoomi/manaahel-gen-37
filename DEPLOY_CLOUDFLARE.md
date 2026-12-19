# Panduan Deploy Gratis ($0/bulan) · Cloudflare Pages + D1 + R2 + Domain `.my.id`

Website **Manaahel Generation 3726** dirancang 100% gratis untuk biaya hosting, database, dan penyimpanan media menggunakan ekosistem **Cloudflare Free Tier**:
- **Cloudflare Pages:** Unlimited bandwidth, CDN global, hingga 20.000 file statis gratis.
- **Cloudflare D1 (SQLite):** 5 GB storage & 5 juta read/hari gratis (untuk moderasi `/karya`, pengumuman `/info`, katalog `/market`, dan arsip tambahan `/galeri`).
- **Cloudflare R2 (Object Storage):** 10 GB storage gratis & **0 egress fee** (untuk unggahan foto karya/galeri dari dashboard admin).

---

## 1. Push Repository ke GitHub

```bash
git checkout -b staging
git add .
git commit -m "Release Manaahel Generation 3726"
git remote add origin https://github.com/DevisRoomi/manaahel-gen-37.git
git push -u origin staging
```

---

## 2. Deploy ke Cloudflare Pages

1. Buka [Cloudflare Dashboard](https://dash.cloudflare.com/) -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Pilih repository `DevisRoomi/manaahel-gen-37` (pilih branch `staging` untuk pratinjau, atau merge ke `main` saat siap rilis publik).
3. Isi konfigurasi build:
   - **Framework preset:** `Astro`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Node.js version:** `22` (Environment Variable: `NODE_VERSION = 22`)
4. Klik **Save and Deploy**. Dalam 1-2 menit, website aktif di `https://manaahel-3726.pages.dev`.

---

## 3. Aktifkan Database D1 & Storage R2 (Gratis)

Jalankan sekali lewat terminal (atau via Cloudflare Dashboard):

```bash
npx wrangler login
npx wrangler d1 create manaahel-db
npx wrangler r2 bucket create manaahel-media
```

Salin `database_id` hasil perintah D1 ke dalam file `wrangler.toml`, lalu terapkan skema tabel:

```bash
npx wrangler d1 execute manaahel-db --remote --file=./db/schema.sql
```

Kemudian di **Cloudflare Dashboard -> Pages -> Project Settings -> Bindings**:
- Tambahkan **D1 database binding**: Variable name `DB` -> pilih `manaahel-db`.
- Tambahkan **R2 bucket binding**: Variable name `MEDIA_BUCKET` -> pilih `manaahel-media`.

---

## 4. Kunci Jalur Admin Tersembunyi (`/studio-mnhl`)

Halaman admin hanya bisa dibuka dengan mengetik langsung URL `/studio-mnhl` (tidak ada tautan di menu, footer, sitemap, dan diblokir `robots.txt` + `noindex`).

Di **Pages -> Settings -> Environment Variables (Production)**, tambahkan secret berikut (centang **Encrypt**):
- `ADMIN_PASSWORD`: kata sandi kuat khusus tim admin Manaahel (jangan pakai sandi akun pribadi!).
- `SESSION_SECRET`: string acak panjang minimal 32 karakter (untuk tanda tangan cookie sesi HMAC-SHA256 `HttpOnly`).

> **Opsional (Keamanan Ekstra Zero Trust):** Aktifkan **Cloudflare Zero Trust -> Access -> Applications -> Self-hosted** untuk path `/studio-mnhl*` dan `/api/admin/*` dengan daftar email pengurus inti, lalu tambahkan env `ALLOW_CF_ACCESS = 1`.

---

## 5. Sambungkan Domain Murah `.my.id`

1. Beli domain `.my.id` (sekitar Rp 12.000 - Rp 25.000/tahun di penyedia registrar lokal seperti Hostdata, Rumahweb, BiznetGio, atau Niagahoster).
2. Di **Cloudflare Dashboard -> Websites -> Add a Site**, masukkan domain Anda (paket **Free**).
3. Ganti Nameserver di panel registrar sesuai 2 nameserver yang diberikan Cloudflare.
4. Di **Cloudflare Pages -> Custom domains -> Set up a custom domain**, masukkan domain Anda (contoh: `manaahel37.my.id`). SSL/HTTPS terbit otomatis dalam beberapa menit.
5. Perbarui field `site` di `astro.config.mjs` dan `src/data/site.ts` jika nama domain berbeda dari `manaahel37.my.id`.
