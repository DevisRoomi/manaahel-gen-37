-- Manaahel Generation 3726 · Cloudflare D1 SQLite Schema (Free Tier: 5 GB)
-- Apply locally:  wrangler d1 execute manaahel-db --local --file=./db/schema.sql
-- Apply remote:   wrangler d1 execute manaahel-db --remote --file=./db/schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS karya_submissions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('desain', 'foto', 'kaligrafi', 'buku', 'tulisan', 'video', 'audio', 'teknologi', 'template', 'lainnya')),
  category_label TEXT NOT NULL,
  summary TEXT NOT NULL,
  body TEXT,
  external_url TEXT,
  media_key TEXT,
  media_url TEXT,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  edit_token_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT,
  reviewed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_karya_status_created ON karya_submissions (status, created_at DESC);

CREATE TABLE IF NOT EXISTS info_announcements (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('penting', 'pendidikan', 'administrasi', 'agenda')),
  category_label TEXT NOT NULL,
  title TEXT NOT NULL,
  published_label TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  body_json TEXT NOT NULL DEFAULT '[]',
  cta_label TEXT,
  cta_url TEXT,
  contact_label TEXT,
  contact_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_info_pinned_created ON info_announcements (pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS market_items (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('apparel', 'drinkware', 'bundle')),
  category_label TEXT NOT NULL,
  badge TEXT NOT NULL DEFAULT 'Official Drop',
  price_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'preorder', 'soldout')),
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 10,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS gallery_uploads (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('koreografi', 'kebersamaan', 'daerah', 'panggung', 'potret', 'academy')),
  category_label TEXT NOT NULL,
  period TEXT NOT NULL,
  location TEXT NOT NULL,
  caption TEXT NOT NULL,
  media_key TEXT NOT NULL,
  src TEXT NOT NULL,
  src_thumb TEXT NOT NULL,
  width INTEGER NOT NULL DEFAULT 1280,
  height INTEGER NOT NULL DEFAULT 960,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_gallery_created ON gallery_uploads (created_at DESC);

-- Flexible CMS key-value store for full site editing from /studio-mnhl:
-- keys: 'site', 'academy', 'members', 'hidden_ids', 'gallery_overrides'
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Native member re-registration submissions (/pendataan). Append-only; PII is admin-only.
CREATE TABLE IF NOT EXISTS member_directory_updates (
  id TEXT PRIMARY KEY,
  member_name TEXT NOT NULL,
  member_key TEXT NOT NULL,
  asal_daerah TEXT NOT NULL,
  domisili_sekarang TEXT,
  kesibukan_kategori TEXT NOT NULL CHECK (kesibukan_kategori IN ('kuliah', 'kerja', 'usaha', 'pondok', 'gap_year', 'lainnya')),
  kesibukan_detail TEXT NOT NULL,
  kontak_wa TEXT,
  sosmed TEXT,
  catatan TEXT,
  motto TEXT,
  pesan_kesan TEXT,
  foto_key TEXT,
  foto_url TEXT,
  show_public INTEGER NOT NULL DEFAULT 0,
  show_photo INTEGER NOT NULL DEFAULT 0,
  show_wa INTEGER NOT NULL DEFAULT 0,
  show_sosmed INTEGER NOT NULL DEFAULT 0,
  profile_status TEXT NOT NULL DEFAULT 'pending' CHECK (profile_status IN ('pending', 'approved', 'hidden')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_pendataan_member_key ON member_directory_updates (member_key);
CREATE INDEX IF NOT EXISTS idx_pendataan_created ON member_directory_updates (created_at DESC);
