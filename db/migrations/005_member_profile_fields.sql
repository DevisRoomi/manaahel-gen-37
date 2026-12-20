-- Migration 005: Member public profile opt-in fields, Motto, Pesan & Kesan, and optional Photo
-- ZERO deletion or modification of the existing 39+ submissions.
-- Existing rows default to show_public = 0, show_photo = 0, show_wa = 0, show_sosmed = 0, profile_status = 'pending'.

ALTER TABLE member_directory_updates ADD COLUMN motto TEXT;
ALTER TABLE member_directory_updates ADD COLUMN pesan_kesan TEXT;
ALTER TABLE member_directory_updates ADD COLUMN foto_key TEXT;
ALTER TABLE member_directory_updates ADD COLUMN foto_url TEXT;
ALTER TABLE member_directory_updates ADD COLUMN show_public INTEGER NOT NULL DEFAULT 0;
ALTER TABLE member_directory_updates ADD COLUMN show_photo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE member_directory_updates ADD COLUMN show_wa INTEGER NOT NULL DEFAULT 0;
ALTER TABLE member_directory_updates ADD COLUMN show_sosmed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE member_directory_updates ADD COLUMN profile_status TEXT NOT NULL DEFAULT 'pending';
