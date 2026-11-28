-- Migrasi 006: Tabel Pemain (Roster & Individual Foul Tracking)
CREATE TABLE IF NOT EXISTS players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    nomor_punggung VARCHAR(10) NOT NULL,
    nama VARCHAR(100) NOT NULL,
    posisi VARCHAR(10) DEFAULT '',
    is_starter BOOLEAN NOT NULL DEFAULT false,
    fouls INTEGER NOT NULL DEFAULT 0 CHECK (fouls >= 0 AND fouls <= 5),
    points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_team_player_number UNIQUE (team_id, nomor_punggung)
);

CREATE INDEX IF NOT EXISTS idx_players_team_id ON players(team_id);
