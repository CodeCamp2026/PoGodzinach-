-- V14: dane demonstracyjne, żeby panel i aplikacja od razu pokazywały realne dane z bazy.
-- Wszystkie konta demo mają hasło: demo1234 (hash PBKDF2 poniżej).
-- Daty są liczone względem current_date, więc dane pozostają aktualne po postawieniu bazy.
-- Identyfikatory są stałe, a wstawianie idempotentne (ON CONFLICT / NOT EXISTS).

-- --- Użytkownicy -----------------------------------------------------------
INSERT INTO users (id, email, password_hash, first_name, last_name, system_role) VALUES
    ('11111111-1111-4111-8111-111111111111', 'mosir@demo.pl', '10000:00112233445566778899aabbccddeeff:82a6812ebfa469d45ce43aa8ac3f9c1933c114c31dd5317ffe3da086a8c7187b', 'Marek', 'Kowalski', 'MOSIR_ADMIN'),
    ('22222222-2222-4222-8222-222222222222', 'dyrektor@demo.pl', '10000:00112233445566778899aabbccddeeff:82a6812ebfa469d45ce43aa8ac3f9c1933c114c31dd5317ffe3da086a8c7187b', 'Anna', 'Nowak', 'SCHOOL_DIRECTOR'),
    ('33333333-3333-4333-8333-333333333333', 'operator@demo.pl', '10000:00112233445566778899aabbccddeeff:82a6812ebfa469d45ce43aa8ac3f9c1933c114c31dd5317ffe3da086a8c7187b', 'Piotr', 'Wiśniewski', 'SCHOOL_OPERATOR'),
    ('44444444-4444-4444-8444-444444444444', 'dyrektor2@demo.pl', '10000:00112233445566778899aabbccddeeff:82a6812ebfa469d45ce43aa8ac3f9c1933c114c31dd5317ffe3da086a8c7187b', 'Ewa', 'Lewandowska', 'SCHOOL_DIRECTOR'),
    ('55555555-5555-4555-8555-555555555555', 'mieszkaniec@demo.pl', '10000:00112233445566778899aabbccddeeff:82a6812ebfa469d45ce43aa8ac3f9c1933c114c31dd5317ffe3da086a8c7187b', 'Tomasz', 'Zieliński', 'USER'),
    ('66666666-6666-4666-8666-666666666666', 'mieszkaniec2@demo.pl', '10000:00112233445566778899aabbccddeeff:82a6812ebfa469d45ce43aa8ac3f9c1933c114c31dd5317ffe3da086a8c7187b', 'Katarzyna', 'Wójcik', 'USER')
ON CONFLICT (email) DO NOTHING;

-- --- Placówki --------------------------------------------------------------
INSERT INTO schools (id, name, address, latitude, longitude) VALUES
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Szkoła Podstawowa nr 1', 'ul. Szkolna 1, Rzeszów', 50.0413, 21.9996),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Liceum Ogólnokształcące nr 2', 'ul. Sportowa 12, Rzeszów', 50.0350, 22.0050)
ON CONFLICT (id) DO NOTHING;

-- --- Członkostwa placówek --------------------------------------------------
INSERT INTO school_memberships (school_id, user_id, role) VALUES
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'DIRECTOR'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-4333-8333-333333333333', 'OPERATOR'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '44444444-4444-4444-8444-444444444444', 'DIRECTOR')
ON CONFLICT (school_id, user_id) DO NOTHING;

-- --- Obiekty sportowe ------------------------------------------------------
INSERT INTO facilities (id, school_id, name, type, description, address, capacity, is_active) VALUES
    ('f1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Boisko Orlik', 'PITCH', 'Boisko ze sztuczną nawierzchnią', 'ul. Szkolna 1', 30, TRUE),
    ('f2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Hala sportowa', 'GYM', 'Pełnowymiarowa hala', 'ul. Szkolna 1', 60, TRUE),
    ('f3333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Basen szkolny', 'POOL', 'Basen 25 m, 6 torów', 'ul. Szkolna 1', 40, TRUE),
    ('f4444444-4444-4444-8444-444444444444', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Boisko wielofunkcyjne', 'PITCH', 'Boisko do koszykówki i siatkówki', 'ul. Sportowa 12', 24, TRUE),
    ('f5555555-5555-4555-8555-555555555555', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Sala gimnastyczna', 'GYM', 'Sala gimnastyczna z zapleczem', 'ul. Sportowa 12', 40, TRUE)
ON CONFLICT (id) DO NOTHING;

-- --- Dostępność ------------------------------------------------------------
-- W dni robocze 08:00–20:00 obiekty są dostępne (od 13 miesięcy wstecz do 2 miesięcy w przód).
INSERT INTO availability_slots (id, facility_id, starts_at, ends_at, status, created_by)
SELECT
    gen_random_uuid(),
    f.id,
    (d::date + time '08:00') AT TIME ZONE 'Europe/Warsaw',
    (d::date + time '20:00') AT TIME ZONE 'Europe/Warsaw',
    'AVAILABLE',
    '11111111-1111-4111-8111-111111111111'
FROM generate_series(
    current_date - interval '13 months',
    current_date + interval '2 months',
    interval '1 day'
) AS d
CROSS JOIN (VALUES
    ('f1111111-1111-4111-8111-111111111111'::uuid),
    ('f2222222-2222-4222-8222-222222222222'::uuid),
    ('f3333333-3333-4333-8333-333333333333'::uuid),
    ('f4444444-4444-4444-8444-444444444444'::uuid),
    ('f5555555-5555-4555-8555-555555555555'::uuid)
) AS f(id)
WHERE extract(isodow FROM d) BETWEEN 1 AND 5
  AND NOT EXISTS (
      SELECT 1 FROM availability_slots a
      WHERE a.facility_id = f.id
        AND a.starts_at = (d::date + time '08:00') AT TIME ZONE 'Europe/Warsaw'
  );

-- Przykładowa blokada niedostępności (remont boiska za tydzień, rano).
INSERT INTO availability_slots (facility_id, starts_at, ends_at, status, note, created_by)
SELECT
    'f1111111-1111-4111-8111-111111111111'::uuid,
    (current_date + interval '7 days' + time '08:00') AT TIME ZONE 'Europe/Warsaw',
    (current_date + interval '7 days' + time '12:00') AT TIME ZONE 'Europe/Warsaw',
    'UNAVAILABLE',
    'Remont nawierzchni',
    '11111111-1111-4111-8111-111111111111'
WHERE NOT EXISTS (
    SELECT 1 FROM availability_slots a
    WHERE a.facility_id = 'f1111111-1111-4111-8111-111111111111'::uuid
      AND a.starts_at = (current_date + interval '7 days' + time '08:00') AT TIME ZONE 'Europe/Warsaw'
      AND a.status = 'UNAVAILABLE'
);

-- --- Rezerwacje indywidualne i grupowe -------------------------------------
-- Jeden obiekt dziennie (rotacja), 16:00–17:30. Przeszłe są wygasłe/anulowane,
-- przyszłe potwierdzone. Nie kolidują z seriami firmowymi (te startują o 18:00).
INSERT INTO reservations (
    facility_id, user_id, type, starts_at, ends_at, participants_count,
    price, status, created_by
)
SELECT
    fac.id,
    CASE WHEN extract(isodow FROM d)::int % 2 = 0
         THEN '55555555-5555-4555-8555-555555555555'::uuid
         ELSE '66666666-6666-4666-8666-666666666666'::uuid END,
    CASE WHEN extract(isodow FROM d)::int IN (2, 4) THEN 'GROUP' ELSE 'INDIVIDUAL' END,
    (d::date + time '16:00') AT TIME ZONE 'Europe/Warsaw',
    (d::date + time '17:30') AT TIME ZONE 'Europe/Warsaw',
    CASE WHEN extract(isodow FROM d)::int IN (2, 4) THEN 10 ELSE 1 END,
    0.00,
    CASE
        WHEN d::date < current_date AND extract(isodow FROM d)::int = 1 THEN 'CANCELLED'
        WHEN d::date < current_date THEN 'EXPIRED'
        ELSE 'CONFIRMED'
    END,
    '11111111-1111-4111-8111-111111111111'
FROM generate_series(
    current_date - interval '5 months',
    current_date + interval '1 month',
    interval '1 day'
) AS d
JOIN (VALUES
    ('f1111111-1111-4111-8111-111111111111'::uuid, 1),
    ('f2222222-2222-4222-8222-222222222222'::uuid, 2),
    ('f3333333-3333-4333-8333-333333333333'::uuid, 3),
    ('f4444444-4444-4444-8444-444444444444'::uuid, 4),
    ('f5555555-5555-4555-8555-555555555555'::uuid, 5)
) AS fac(id, ord) ON fac.ord = 1 + (extract(doy FROM d)::int % 5)
WHERE extract(isodow FROM d) BETWEEN 1 AND 5
  AND NOT EXISTS (
      SELECT 1 FROM reservations r
      WHERE r.facility_id = fac.id
        AND r.starts_at = (d::date + time '16:00') AT TIME ZONE 'Europe/Warsaw'
  );

-- --- Firmy i serie rezerwacji cyklicznych ----------------------------------
INSERT INTO companies (id, name, contact_name, contact_email, contact_phone) VALUES
    ('c1111111-1111-4111-8111-111111111111', 'Szkoła Tańca Rytm', 'Marta Dąbrowska', 'kontakt@rytm.example', '600 100 200'),
    ('c2222222-2222-4222-8222-222222222222', 'Klub Piłkarski Orzeł', 'Jan Mazur', 'biuro@orzel.example', '600 300 400'),
    ('c3333333-3333-4333-8333-333333333333', 'TechSoft Sp. z o.o.', 'Paweł Krawczyk', 'hr@techsoft.example', '600 500 600')
ON CONFLICT (id) DO NOTHING;

INSERT INTO reservation_series (
    id, company_id, facility_id, created_by, weekday,
    starts_at_local, ends_at_local, valid_from, valid_until,
    participants_count, status
) VALUES
    ('d1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111',
     'f1111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222',
     3, time '18:00', time '20:00', current_date - 90, current_date + 120, 14, 'ACTIVE'),
    ('d2222222-2222-4222-8222-222222222222', 'c2222222-2222-4222-8222-222222222222',
     'f4444444-4444-4444-8444-444444444444', '44444444-4444-4444-8444-444444444444',
     5, time '18:00', time '20:00', current_date - 60, current_date + 90, 18, 'ACTIVE')
ON CONFLICT (id) DO NOTHING;

-- Wystąpienia serii (przeszłe i przyszłe) jako rezerwacje firmowe.
INSERT INTO reservations (
    facility_id, company_id, series_id, type, starts_at, ends_at,
    participants_count, price, status, created_by
)
SELECT
    rs.facility_id,
    rs.company_id,
    rs.id,
    'COMPANY',
    (d::date + rs.starts_at_local) AT TIME ZONE 'Europe/Warsaw',
    (d::date + rs.ends_at_local) AT TIME ZONE 'Europe/Warsaw',
    COALESCE(rs.participants_count, 1),
    0.00,
    CASE WHEN d::date < current_date THEN 'EXPIRED' ELSE 'CONFIRMED' END,
    rs.created_by
FROM reservation_series rs
CROSS JOIN generate_series(
    rs.valid_from::timestamp,
    LEAST(rs.valid_until, current_date + interval '1 month')::timestamp,
    interval '1 day'
) AS d
WHERE extract(isodow FROM d) = rs.weekday
  AND rs.status = 'ACTIVE'
  AND NOT EXISTS (
      SELECT 1 FROM reservations r
      WHERE r.facility_id = rs.facility_id
        AND r.starts_at = (d::date + rs.starts_at_local) AT TIME ZONE 'Europe/Warsaw'
  );
