-- Logi wejść/wyjść: faktyczne użycia dostępu (QR/NFC) do analizy zdarzeń.
CREATE TABLE access_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(id),
    reservation_id UUID NULL REFERENCES reservations(id),
    user_id UUID NULL REFERENCES users(id),
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('ENTRY', 'EXIT')),
    method VARCHAR(8) NOT NULL CHECK (method IN ('QR', 'NFC')),
    result VARCHAR(16) NOT NULL CHECK (result IN ('GRANTED', 'DENIED')),
    reason VARCHAR(64) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_access_events_facility_created_at ON access_events(facility_id, created_at DESC);
CREATE INDEX idx_access_events_user_created_at ON access_events(user_id, created_at DESC);
