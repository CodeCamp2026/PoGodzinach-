# CLAUDE.md — instrukcje dla Claude Code

Przed rozpoczęciem pracy:
1. Przeczytaj `AGENTS.md`.
2. Przeczytaj `PRD.md`.
3. Przeczytaj odpowiednią sekcję `ARCHITECTURE.md`.
4. Sprawdź `TASKS.md` i wybierz konkretne zadanie.
5. Sprawdź istniejący kod i konwencje repozytorium przed edycją.

## Priorytety

- Traktuj `AGENTS.md` jako wspólne zasady dla wszystkich agentów.
- Traktuj `PRD.md` i `ARCHITECTURE.md` jako źródła prawdy.
- Aktualizuj `TASKS.md` po zakończeniu zadania.
- Nie implementuj funkcji poza MVP bez wyraźnej prośby.
- Nie zmieniaj dokumentacji bazowej bez uzasadnienia i zgody.

## Styl implementacji

- KISS, YAGNI, DRY.
- Małe, spójne zmiany.
- Czytelny kod i jawna walidacja.
- Bez nadmiarowych abstrakcji i mikroserwisów.
- Nie dodawaj płatności — każda rezerwacja ma `0.00 PLN`.
- Dostępność ma tylko `AVAILABLE` i `UNAVAILABLE`.
- Kalendarz: krok 30 minut; minimalna rezerwacja 60 minut.
- Harmonogram jest ręczny; bez automatycznego wyliczania z planu lekcji.
- Operator szkoły ma wyłącznie ekran kontroli: jednorazowy QR albo czytnik NFC HCE na Androidzie, zawsze z decyzją backendu.
- Mieszkaniec skanuje QR operatora; Android może emulować kartę HCE. iOS i Expo Go używają fallbacku QR; nie udawaj NFC tagiem NDEF.
- Nie twórz tabeli `access_logs`.

## Praca z API i bazą

- Kontrakty API znajdują się w `ARCHITECTURE.md`.
- Waliduj uprawnienia po stronie backendu.
- Zabezpieczaj rezerwacje przed wyścigami i kolizjami.
- Nie przyjmuj ceny ani roli od klienta jako zaufanych danych.
- Tokeny dostępu i QR challenge muszą być losowe, ograniczone czasowo i weryfikowane przez backend.

## Po zakończeniu

Podaj:
- zmienione pliki,
- zrealizowane zachowanie,
- komendy testowe i ich wynik,
- znane ograniczenia,
- kolejne sensowne zadanie.

Nie deklaruj testów, których faktycznie nie uruchomiłeś.
