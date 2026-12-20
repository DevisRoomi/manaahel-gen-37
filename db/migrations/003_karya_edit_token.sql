-- Migration 003: Add self-edit token hash and updated_at timestamp to karya_submissions
-- Raw edit tokens are NEVER stored in D1; only SHA-256 hex digests are saved.
-- Existing rows created before this migration have edit_token_hash = NULL (Admin-only editable).

ALTER TABLE karya_submissions ADD COLUMN edit_token_hash TEXT;
ALTER TABLE karya_submissions ADD COLUMN updated_at TEXT;
