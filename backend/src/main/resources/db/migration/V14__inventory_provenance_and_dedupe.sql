-- Importy katalogowe są identyfikowane trwałym kluczem źródłowym, aby kolejne
-- uruchomienia importera aktualizowały rekordy zamiast tworzyć ich kopie.
ALTER TABLE schools
    ADD COLUMN IF NOT EXISTS source_key VARCHAR(100),
    ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(100),
    ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS source_note TEXT,
    ADD COLUMN IF NOT EXISTS source_as_of DATE;

ALTER TABLE facilities
    ADD COLUMN IF NOT EXISTS source_key VARCHAR(100),
    ADD COLUMN IF NOT EXISTS source_note TEXT,
    ADD COLUMN IF NOT EXISTS source_as_of DATE,
    ADD COLUMN IF NOT EXISTS verification_status VARCHAR(30) NOT NULL DEFAULT 'UNVERIFIED';

CREATE UNIQUE INDEX IF NOT EXISTS idx_schools_source_key
    ON schools(source_key) WHERE source_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_facilities_source_key
    ON facilities(source_key) WHERE source_key IS NOT NULL;

ALTER TABLE facilities
    ADD CONSTRAINT chk_facilities_verification_status
    CHECK (verification_status IN ('UNVERIFIED', 'VERIFIED'));
