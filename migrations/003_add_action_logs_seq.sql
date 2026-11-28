-- Migrasi 003: Tambahkan kolom urutan serial pada action_logs untuk determinisme strict
ALTER TABLE action_logs ADD COLUMN IF NOT EXISTS seq BIGSERIAL;
CREATE INDEX IF NOT EXISTS idx_action_logs_seq ON action_logs(match_id, seq DESC);
