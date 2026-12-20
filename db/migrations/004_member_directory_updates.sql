-- Migration 004: Native member re-registration table (/pendataan)
-- Append-only submissions (no silent overwrite of another member's record).
-- Admin exports CSV (latest-per-member or all rows) and deletes spam/duplicates in /studio-mnhl.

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
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_pendataan_member_key ON member_directory_updates (member_key);
CREATE INDEX IF NOT EXISTS idx_pendataan_created ON member_directory_updates (created_at DESC);
