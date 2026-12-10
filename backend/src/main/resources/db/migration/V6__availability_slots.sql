-- B-022: ręcznie ustawiane przedziały dostępności/niedostępności obiektów (ARCHITECTURE 5.5)
CREATE TABLE IF NOT EXISTS availability_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL,
    note TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_availability_slots_status CHECK (status IN ('AVAILABLE', 'UNAVAILABLE')),
    CONSTRAINT chk_availability_slots_time CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_availability_slots_facility_id ON availability_slots(facility_id);
CREATE INDEX IF NOT EXISTS idx_availability_slots_range ON availability_slots(facility_id, starts_at, ends_at);
