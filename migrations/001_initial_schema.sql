-- Migrasi 001: Skema Utama Basket Scoreboard
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tabel Pengguna (Admin)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabel Pertandingan
CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'live',
    state JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabel Tim
CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    sisi VARCHAR(1) NOT NULL CHECK (sisi IN ('A', 'B')),
    nama VARCHAR(100) NOT NULL,
    singkatan VARCHAR(10) NOT NULL,
    warna VARCHAR(30) NOT NULL DEFAULT '#dc2626',
    logo_path VARCHAR(255),
    CONSTRAINT uq_match_team_sisi UNIQUE (match_id, sisi)
);

-- Tabel Log Aksi (Undo & Audit Trail)
CREATE TABLE IF NOT EXISTS action_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    tipe_aksi VARCHAR(100) NOT NULL,
    payload JSONB,
    state_sebelum JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index untuk performa query
CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);
CREATE INDEX IF NOT EXISTS idx_matches_created ON matches(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teams_match_id ON teams(match_id);
CREATE INDEX IF NOT EXISTS idx_action_logs_match_created ON action_logs(match_id, created_at DESC);
