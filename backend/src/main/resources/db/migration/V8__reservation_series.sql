-- B-041: reservation_series table
CREATE TABLE IF NOT EXISTS reservation_series (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id),
    facility_id UUID NOT NULL REFERENCES facilities(id),
    created_by UUID NOT NULL REFERENCES users(id),
    weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    starts_at_local TIME NOT NULL,
    ends_at_local TIME NOT NULL,
    valid_from DATE NOT NULL,
    valid_until DATE NOT NULL,
    participants_count INTEGER,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at_local > starts_at_local),
    CHECK (valid_until >= valid_from),
    CHECK (status IN ('ACTIVE', 'CANCELLED'))
);

CREATE INDEX IF NOT EXISTS idx_reservation_series_facility_id ON reservation_series(facility_id);
CREATE INDEX IF NOT EXISTS idx_reservation_series_company_id ON reservation_series(company_id);
