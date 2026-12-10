-- B-030: tabela rezerwacji wg ARCHITECTURE 5.8.
CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL,
    user_id UUID REFERENCES users(id),
    company_id UUID,
    series_id UUID,
    type VARCHAR(20) NOT NULL DEFAULT 'INDIVIDUAL',
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    participants_count INT NOT NULL DEFAULT 1,
    price NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_reservations_time CHECK (ends_at > starts_at),
    CONSTRAINT chk_reservations_price CHECK (price = 0.00),
    CONSTRAINT chk_reservations_participants CHECK (participants_count >= 1),
    CONSTRAINT chk_reservations_type CHECK (type IN ('INDIVIDUAL', 'GROUP', 'COMPANY')),
    CONSTRAINT chk_reservations_status CHECK (status IN ('CONFIRMED', 'CANCELLED', 'EXPIRED'))
);

CREATE INDEX IF NOT EXISTS idx_reservations_facility_time ON reservations(facility_id, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_confirmed_range
    ON reservations(facility_id, starts_at, ends_at) WHERE status = 'CONFIRMED';

-- Klucze obce do tabel, które są tworzone w innych migracjach. Dodajemy je
-- warunkowo, aby ta migracja była poprawna także wtedy, gdy moduł placówek,
-- firm lub serii nie został jeszcze wdrozony.
DO $$
BEGIN
    IF to_regclass('public.facilities') IS NOT NULL THEN
        ALTER TABLE reservations
            ADD CONSTRAINT fk_reservations_facility FOREIGN KEY (facility_id) REFERENCES facilities(id);
    END IF;
    IF to_regclass('public.companies') IS NOT NULL THEN
        ALTER TABLE reservations
            ADD CONSTRAINT fk_reservations_company FOREIGN KEY (company_id) REFERENCES companies(id);
    END IF;
    IF to_regclass('public.reservation_series') IS NOT NULL THEN
        ALTER TABLE reservations
            ADD CONSTRAINT fk_reservations_series FOREIGN KEY (series_id) REFERENCES reservation_series(id);
    END IF;
END $$;
