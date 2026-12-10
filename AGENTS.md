# AGENTS.md — wspólne instrukcje dla agentów

Ten plik obowiązuje wszystkie narzędzia AI pracujące w repozytorium, w szczególności Claude Code i OpenCode.

## 1. Źródła prawdy i kolejność ważności

1. `PRD.md` — wymagania produktu i zaakceptowany zakres.
2. `ARCHITECTURE.md` — architektura, model danych, kontrakty API i decyzje techniczne.
3. `TASKS.md` — aktualny podział pracy i status zadań.
4. `README.md` — instrukcja uruchomienia projektu.
5. `CLAUDE.md` — dodatkowe wskazówki dla Claude Code; nie może być sprzeczny z tym plikiem.

Jeżeli dokumenty są sprzeczne, nie wybieraj samodzielnie jednej wersji. Zgłoś konflikt i zaproponuj aktualizację dokumentacji.

## 2. Zasady pracy

- Przed zmianą kodu przeczytaj odpowiednie dokumenty.
- Najpierw sprawdź istniejącą strukturę repozytorium i konwencje projektu.
- Nie twórz nowej architektury, frameworka ani abstrakcji bez uzasadnienia.
- Wykonuj małe, kompletne i łatwe do sprawdzenia zadania.
- Nie zmieniaj niezwiązanych plików.
- Nie usuwaj istniejących funkcji bez wyraźnej potrzeby i zgody.
- Nie dodawaj zależności, jeśli problem można rozwiązać bez nich.
- Nie implementuj funkcji oznaczonych jako poza MVP, chyba że użytkownik wyraźnie o to poprosi.
- Jeśli wymaganie jest niejasne, zadaj jedno konkretne pytanie albo oznacz założenie w podsumowaniu.
- Nie udawaj, że testy, build lub integracja zostały wykonane, jeśli nie zostały uruchomione.

## 3. Zasady kodowania — KISS, YAGNI, DRY

### KISS
- Wybieraj najprostsze rozwiązanie, które spełnia wymaganie.
- Preferuj czytelne funkcje i jawne przepływy.
- Unikaj nadmiernych warstw, generycznych frameworków i wzorców „na zapas”.

### YAGNI
- Nie implementuj przyszłych funkcji bez zadania.
- Nie dodawaj płatności, ocen, rekomendacji AI, importu CSV ani automatycznego planowania, jeśli nie ma ich w aktualnym zadaniu.
- Nie projektuj rozbudowanego systemu uprawnień, gdy MVP wymaga tylko ról MOSiR, dyrektora, operatora wejścia i użytkownika.

### DRY
- Nie kopiuj tej samej logiki walidacji lub reguł biznesowych.
- Wspólną logikę umieszczaj w odpowiednim module, ale nie twórz abstrakcji dla pojedynczego użycia bez realnej korzyści.

## 4. Reguły domenowe, których nie wolno naruszać

- Wszystkie rezerwacje mają cenę `0.00 PLN`; nie implementuj płatności.
- Dostępność ma dokładnie dwa statusy: `AVAILABLE` i `UNAVAILABLE`.
- Siatka czasu ma krok 30 minut.
- Minimalny czas rezerwacji to 60 minut.
- Dostępność ustawiana jest ręcznie; automatyczne wyliczanie z planu lekcji jest poza MVP.
- Rezerwacje indywidualne i grupowe są w zakresie MVP.
- Rezerwacje cykliczne dla firm tworzy dyrektor po uzgodnieniu z firmą.
- Dyrektor może nadać pracownikowi uprawnienia operatora wejścia.
- Operator wejścia ma wyłącznie ekran kontroli: wyświetla challenge QR albo czyta kartę HCE na Androidzie i pokazuje decyzję backendu. Nie dostaje panelu szkoły.
- Mieszkaniec skanuje kod QR pracownika albo przykłada telefon Android z aktywnym HCE do telefonu operatora. iOS/Expo Go/brak obsługi HCE musi mieć fallback QR. Nie używaj zwykłego NFC tagu.
- NFC przenosi wyłącznie nieprzezroczyste poświadczenie; bez danych osobowych/rezerwacji. Backend pozostaje jedynym miejscem decyzji.
- Nie twórz tabeli `access_logs`; została świadomie wyłączona dla uproszczenia.
- Statystyki MOSiR są nice-to-have, nie blokują MVP.
- Nie implementuj automatycznego generowania wolnych terminów na podstawie planu lekcji.

## 5. Bezpieczeństwo

- Nigdy nie zapisuj haseł w postaci jawnej.
- Nie umieszczaj sekretów, kluczy API ani haseł w repozytorium.
- Token aktywacyjny dyrektora powinien być jednorazowy, losowy, ograniczony czasowo i przechowywany bezpiecznie (preferowany hash tokenu).
- Token dostępu i QR challenge nie mogą być przewidywalnymi ID. Challenge: ≥128 bitów, hash-only, 60 s, jednorazowy.
- Nie ufaj danym z aplikacji klienckiej; uprawnienia i dostępność sprawdzaj w backendzie.
- Każdy endpoint administracyjny musi sprawdzać rolę i zakres placówki.
- Operator wejścia nie może wywoływać endpointów zarządzania szkołą.
- Nie loguj tokenów dostępu, kodów challenge ani danych uwierzytelniających.
- HCE aktywuj tylko na ekranie użytkownika, ogranicz czas/odczyty i czyść poświadczenie przy wyjściu z ekranu.
- Przy rezerwacji sprawdzaj kolizje w sposób odporny na równoczesne żądania.

## 6. Testy i jakość

- Dodaj lub zaktualizuj testy dla każdej zmiany logiki biznesowej.
- Testuj przypadki negatywne, nie tylko poprawny scenariusz.
- Szczególnie testuj: nakładające się rezerwacje, minimalny czas 60 minut, krok 30 minut, statusy dostępności, uprawnienia operatora, wygasłe/anulowane tokeny i wygasłe/użyte challenge.
- Uruchom testy właściwego modułu po zmianie.
- Przed zakończeniem zadania uruchom dostępne lint/typecheck/test/build, jeśli projekt je udostępnia.
- Zgłoś dokładnie, co zostało uruchomione i jaki był wynik.

## 7. Format zakończenia zadania

Na koniec podaj:
1. Co zostało zmienione.
2. Najważniejsze pliki.
3. Jakie testy/komendy uruchomiono i wyniki.
4. Co pozostało do zrobienia.
5. Nierozstrzygnięte założenia lub ryzyka.

## 8. Ochrona dokumentacji

Nie zmieniaj `PRD.md`, `ARCHITECTURE.md`, `AGENTS.md`, `CLAUDE.md` ani `TASKS.md` w ramach zwykłego zadania implementacyjnego, chyba że:
- zadanie wyraźnie dotyczy dokumentacji, albo
- implementacja ujawniła konieczną rozbieżność.

W drugim przypadku opisz rozbieżność i poproś o zgodę na aktualizację dokumentów.
