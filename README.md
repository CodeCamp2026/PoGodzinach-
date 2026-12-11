# Sport po dzwonku

**Szkolne boiska, sale i baseny dostępne dla mieszkańców po lekcjach.**

Szkoła udostępnia wolne godziny, mieszkaniec rezerwuje je w telefonie za 0,00 zł, a na miejscu wejście potwierdza jednorazowy kod QR. Projekt hackathonowy.

## Co obejmuje

| Kto | Gdzie | Co robi |
|---|---|---|
| Mieszkaniec | aplikacja mobilna | mapa i lista obiektów, rezerwacja indywidualna lub grupowa, wejście i wyjście kodem QR |
| Operator wejścia (pracownik szkoły) | aplikacja mobilna | pokazuje kod QR i widzi decyzję: wpuścić lub nie |
| Dyrektor szkoły | panel web | obiekty, kalendarz dostępności, rezerwacje, serie dla firm, operatorzy, logi wejść, statystyki |
| MOSiR | panel web | placówki i obiekty w całym mieście, konta dyrektorów, mapa, statystyki |

## Dokumentacja dla jury

1. [Rozwiązanie biznesowe](docs/01-biznes.md)
2. [Działanie aplikacji](docs/02-dzialanie-aplikacji.md)
3. [Architektura](docs/03-architektura.md)
4. [Bezpieczeństwo i ograniczenia](docs/04-bezpieczenstwo.md)
5. [Plan projektu](docs/05-plan-projektu.md)

Dokumenty robocze zespołu: [PRD.md](PRD.md), [ARCHITECTURE.md](ARCHITECTURE.md). Opis API: [backend/openapi.yaml](backend/openapi.yaml).

## Technologie

Aplikacja mobilna: React Native, Expo, TypeScript. Panel: React, Vite, TypeScript. Backend: Kotlin, Ktor. Baza: PostgreSQL 16 z migracjami Flyway. Mapy: OpenStreetMap i OpenFreeMap.

## Uruchomienie

Wymagania: Docker z Compose, Node.js 20 lub nowszy. Backend bez Dockera wymaga Javy 21.

```bash
./start.sh --docker --expo-go
```

Skrypt uruchamia bazę, wykonuje migracje, wgrywa katalog obiektów i konta demo, a potem startuje backend, panel i aplikację mobilną.

| Usługa | Adres |
|---|---|
| Panel web | http://localhost:5173 |
| API | http://localhost:8080 (`/health` sprawdza działanie) |
| Swagger UI (przeglądarka API) | http://localhost:8083 |
| PostgreSQL | `localhost:5433` |

Telefon musi znać adres komputera: skopiuj `mobile/.env.example` do `mobile/.env`, ustaw `EXPO_PUBLIC_API_URL` i połącz oba urządzenia z tą samą siecią. Dev build, NFC i dwa telefony naraz opisuje [mobile/README.md](mobile/README.md).

### Konta demo

Hasło do wszystkich: `demo1234`. Tylko do użytku lokalnego; przy `APP_ENV=production` backend nie wystartuje, jeśli te konta są w bazie.

| E-mail | Rola | Gdzie się zalogować |
|---|---|---|
| `mosir@demo.pl` | MOSiR | panel web |
| `dyrektor@demo.pl` | dyrektor szkoły | panel web |
| `operator@demo.pl` | operator wejścia | aplikacja mobilna |
| `anna@demo.pl` | mieszkaniec | aplikacja mobilna |

Dane demo zawierają katalog obiektów, ale **nie zawierają wolnych terminów**. Przed pierwszą rezerwacją dyrektor musi ustawić dostępność w kalendarzu.

## Testy

```bash
cd backend && ./gradlew test
cd web && npm test
```

## Struktura repozytorium

```
backend/   API, reguły biznesowe, migracje i dane demo
web/       panel MOSiR i szkoły
mobile/    aplikacja mieszkańca i operatora
scripts/   uruchamianie aplikacji na dwóch telefonach
docs/      dokumentacja
```
