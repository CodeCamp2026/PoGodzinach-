# Backend

Kotlin/JVM, REST API (`/api/v1`), PostgreSQL. Modularny monolit.

Moduły w `src/main/kotlin/pl/pogodzinach/` odpowiadają sekcji 3 `ARCHITECTURE.md`.
Migracje: `src/main/resources/db/migration/`.

Framework: Ktor. Migracje: Flyway.

## Lokalna baza i konta demo

Z katalogu głównego repozytorium uruchom PostgreSQL i backend:

```bash
docker compose up -d postgres backend
curl http://localhost:8080/health
```

Backend automatycznie wykonuje migracje Flyway. PostgreSQL jest dostępny z hosta pod `localhost:5433`;
backend w Compose łączy się z usługą `postgres` wewnątrz sieci Compose.

Katalog danych demonstracyjnych z Lublina oraz cztery konta demo zaimportuj ręcznie tylko do lokalnej/testowej bazy:

```bash
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U pogodzinach -d pogodzinach \
  < backend/src/main/resources/db/seed/lublin-demo.sql
```

Import jest idempotentny po kluczach źródłowych. Dodaje 74 lokalizacje kampusów i 121 obiektów sportowych.
Nie tworzy dostępnych terminów ani rezerwacji: opublikowane harmonogramy szkolne i historyczne wakacyjne
nie są potwierdzeniem dostępności dla mieszkańców.

Konta demo mają wspólne hasło `demo1234`:

| Email | Rola | Widok |
|---|---|---|
| `mosir@demo.pl` | MOSIR_ADMIN | panel MOSiR (web) |
| `dyrektor@demo.pl` | SCHOOL_DIRECTOR | panel placówki (web) |
| `operator@demo.pl` | SCHOOL_OPERATOR | aplikacja mobilna — kontrola wejścia |
| `anna@demo.pl` | USER | aplikacja mobilna — katalog i rezerwacje |

Hasła w seedzie są zapisane wyłącznie jako hashe PBKDF2. Te konta są przeznaczone do lokalnych testów.

## Swagger UI i testowanie API

Specyfikacja OpenAPI znajduje się w `backend/openapi.yaml` i opisuje endpointy
zaimplementowane na aktualnym branchu. Z katalogu głównego repozytorium uruchom:

```bash
docker compose up -d swagger-ui
```

Otwórz `http://localhost:8083`. Backend powinien działać pod `http://localhost:8080`.
W Swagger UI wybierz **Authorize** i wklej pole `token` z odpowiedzi
`POST /api/v1/auth/login` (bez dodawania prefiksu `Bearer`). Publiczne endpointy,
np. rejestrację, logowanie i katalog obiektów, można wywołać bez autoryzacji.
