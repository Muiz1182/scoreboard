-- Migrasi 005: Tambah kolom sponsor_path, sponsor_type, dan sub_text pada matches
ALTER TABLE matches ADD COLUMN IF NOT EXISTS sponsor_path VARCHAR(255);
ALTER TABLE matches ADD COLUMN IF NOT EXISTS sponsor_type VARCHAR(20) DEFAULT 'image';
ALTER TABLE matches ADD COLUMN IF NOT EXISTS sub_text VARCHAR(100) DEFAULT 'FINAL • JAKARTA';
