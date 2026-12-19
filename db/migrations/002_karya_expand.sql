-- Migration 002: Expand karya_submissions.category CHECK constraint for
-- buku/PDF, audio/kajian, template/resource, and lainnya.
-- SQLite cannot alter a CHECK constraint in place, so we rebuild the table safely.

PRAGMA foreign_keys = OFF;

CREATE TABLE karya_submissions_new (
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
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  reviewed_at TEXT
);

INSERT INTO karya_submissions_new
  (id, code, title, author_name, category, category_label, summary, body, external_url, media_key, media_url, status, created_at, reviewed_at)
SELECT
  id, code, title, author_name, category, category_label, summary, body, external_url, media_key, media_url, status, created_at, reviewed_at
FROM karya_submissions;

DROP TABLE karya_submissions;
ALTER TABLE karya_submissions_new RENAME TO karya_submissions;
CREATE INDEX IF NOT EXISTS idx_karya_status_created ON karya_submissions (status, created_at DESC);

PRAGMA foreign_keys = ON;
