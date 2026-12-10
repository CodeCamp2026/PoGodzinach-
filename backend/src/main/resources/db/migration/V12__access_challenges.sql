-- Krótkotrwałe wyzwania QR operatora. To stan bieżącego procesu, nie historia wejść.
CREATE TABLE access_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_hash CHAR(64) NOT NULL UNIQUE,
    facility_id UUID NOT NULL REFERENCES facilities(id),
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('ENTRY', 'EXIT')),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ NULL,
    status VARCHAR(8) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'GRANTED', 'DENIED', 'EXPIRED')),
    reason VARCHAR(64) NULL
);

CREATE INDEX idx_access_challenges_created_by ON access_challenges(created_by, created_at DESC);
CREATE INDEX idx_access_challenges_expires_at ON access_challenges(expires_at);
