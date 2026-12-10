-- Minimal reservations table needed for B-044 (company series occurrences).
-- Kept consistent with ARCHITECTURE 5.8.
CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(id),
    user_id UUID REFERENCES users(id),
    company_id UUID REFERENCES companies(id),
    series_id UUID REFERENCES reservation_series(id),
    type VARCHAR(20) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    participants_count INTEGER NOT NULL DEFAULT 1,
    price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at > starts_at),
    CHECK (price = 0.00),
    CHECK (type IN ('INDIVIDUAL', 'GROUP', 'COMPANY')),
    CHECK (status IN ('CONFIRMED', 'CANCELLED', 'EXPIRED'))
);

CREATE INDEX IF NOT EXISTS idx_reservations_facility_time ON reservations(facility_id, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_reservations_series_id ON reservations(series_id);
