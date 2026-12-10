# Sport po dzwonku

Platforma do udostępniania mieszkańcom szkolnych obiektów sportowych poza godzinami zajęć.

## Repozytorium dokumentacji

- [CONTRIBUTING.md](./CONTRIBUTING.md) — jak pracujemy w zespole: branche, zadania, PR.
- [PRD.md](./PRD.md) — problem, użytkownicy, zakres MVP i kryteria akceptacji.
- [AGENTS.md](./AGENTS.md) — wspólne instrukcje dla agentów AI.
- [ARCHITECTURE.md](./ARCHITECTURE.md) — stack, model danych, uprawnienia, przepływy i endpointy API.
- [TASKS.md](./TASKS.md) — podział prac i status zadań.
- [CLAUDE.md](./CLAUDE.md) — dodatkowe instrukcje dla Claude Code.

## Założenia MVP

- Aplikacja mobilna: React Native + Expo + TypeScript.
- Backend: Kotlin/JVM.
- Baza danych: PostgreSQL.
- Mapa: OpenFreeMap lub kompatybilne rozwiązanie.
- Panel webowy: technologia do potwierdzenia w repozytorium.
- Wszystkie rezerwacje kosztują 0,00 zł.
- Brak płatności online.
- Dostępność ma dwa statusy: `AVAILABLE` i `UNAVAILABLE`.
- Krok kalendarza: 30 minut.
- Minimalna rezerwacja: 1 godzina.
- Dostęp: jednorazowy QR pracownika skanowany przez mieszkańca (NFC nierozstrzygnięte).
- Pracownik szkoły ma wyłącznie ekran z kodem QR i wynikiem weryfikacji.
- Rezerwacje firmowe cykliczne tworzy dyrektor po uzgodnieniu z firmą.
- Statystyki MOSiR są nice-to-have.
- Nie tworzymy tabeli `access_logs`.

## Uruchomienie

Dokumentacja opisuje założenia produktu i architektury, ale nie zawiera jeszcze komend uruchomieniowych konkretnego projektu. Po sprawdzeniu struktury repozytorium uzupełnij tę sekcję o:
- wymagania środowiskowe,
- konfigurację `.env`,
- uruchomienie PostgreSQL,
- uruchomienie backendu,
- uruchomienie panelu web,
- uruchomienie aplikacji Expo,
- testy i build.

Nie commituj plików `.env` ani sekretów.

## Zasady pracy

Stosuj KISS, YAGNI i DRY. Przed implementacją przeczytaj `AGENTS.md`, `PRD.md` i odpowiednią część `ARCHITECTURE.md`.
