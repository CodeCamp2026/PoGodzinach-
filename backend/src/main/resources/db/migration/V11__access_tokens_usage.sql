-- B-052/B-054: minimalny stan kierunku skanowania (bez access_logs)
ALTER TABLE access_tokens ADD COLUMN IF NOT EXISTS entry_used_at TIMESTAMPTZ NULL;
ALTER TABLE access_tokens ADD COLUMN IF NOT EXISTS exit_used_at TIMESTAMPTZ NULL;
