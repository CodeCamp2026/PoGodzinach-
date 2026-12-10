# Jak pracujemy

Zasady kodowania i reguły domenowe są w [AGENTS.md](./AGENTS.md). Tu jest tylko organizacja pracy w zespole.

## Start

```bash
git clone git@github.com:CodeCamp2026/PoGodzinach-.git
cd PoGodzinach-
cp .env.example .env
```

## Branie zadania

1. Wybierz zadanie ze statusem `TODO` w [TASKS.md](./TASKS.md).
2. Wpisz się jako właściciel, ustaw `IN_PROGRESS` i zmerguj to od razu osobnym, małym PR, żeby inni to widzieli.
3. Jedna osoba, jedno zadanie naraz. Po skończeniu ustaw `DONE` w PR z kodem.

## Branche i commity

- Nie pushujemy bezpośrednio na `main`.
- Branch od aktualnego `main`: `feat/B-001-konfiguracja-backendu`, `fix/B-035-kolizje`, `docs/...`.
- Commit: `typ(obszar): opis (ID)`, np. `feat(backend): konfiguracja aplikacji (B-001)`.
  Typy: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.
- Przed otwarciem PR dociągnij zmiany: `git pull --rebase origin main`.

## Pull request

- Mały: jedno zadanie.
- Minimum 1 akceptacja innej osoby.
- Merge przez „Squash and merge”, potem usuń branch.

## Jak uniknąć konfliktów

- Zmianę kontraktu API lub modelu danych najpierw uzgodnij i opisz w `ARCHITECTURE.md` (osobny PR).
- Migracje nazywaj znacznikiem czasu (`V202612101530__create_schools.sql`), nie kolejnym numerem.
- Nie edytuj migracji, która jest już na `main`; dodaj nową.
- Nie formatuj przy okazji plików, których nie dotyczy zadanie.

## Sekrety

`.env`, klucze i hasła nie trafiają do repo. Jeśli coś wycieknie, zgłoś to zespołowi i zmień sekret: samo usunięcie pliku nie czyści historii.
