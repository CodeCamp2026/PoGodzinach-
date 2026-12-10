# Backend

Kotlin/JVM, REST API (`/api/v1`), PostgreSQL. Modularny monolit.

Moduły w `src/main/kotlin/pl/pogodzinach/` odpowiadają sekcji 3 `ARCHITECTURE.md`.
Migracje: `src/main/resources/db/migration/`.

Framework i narzędzie migracji: do ustalenia (B-001, B-002).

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
