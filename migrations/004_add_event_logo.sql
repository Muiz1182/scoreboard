-- Migrasi 004: Tambah kolom event_logo_path pada tabel matches
ALTER TABLE matches ADD COLUMN IF NOT EXISTS event_logo_path VARCHAR(255);
