# Bezpieczeństwo i ograniczenia

## Role i uprawnienia

| Operacja               | MOSiR |   Dyrektor    |   Operator    | Mieszkaniec |
| ---------------------- | :---: | :-----------: | :-----------: | :---------: |
| Zarządzanie placówkami |   ✓   |       —       |       —       |      —      |
| Obiekty i dostępność   |   ✓   | własna szkoła |       —       |      —      |
| Operatorzy             |   ✓   | własna szkoła |       —       |      —      |
| Serie firmowe          |   ✓   | własna szkoła |       —       |      —      |
| Rezerwacja dla siebie  |   —   |       —       |       —       |      ✓      |
| Kontrola wejścia       |   ✓   | własna szkoła | własna szkoła |      —      |
| Logi wejść obiektu     |   ✓   | własna szkoła |       —       |      —      |

Uprawnienia sprawdza serwer przy każdym żądaniu, także zakres szkoły.

## Zastosowane zabezpieczenia

- Hasła zapisane jako skrót PBKDF2 z solą, nigdy jawnie.
- Token aktywacyjny dyrektora: losowy, jednorazowy, ważny 48 godzin, w bazie tylko skrót.
- Poświadczenie rezerwacji: losowe, w bazie tylko skrót, ważne w oknie rezerwacji z buforem 15 minut. Anulowanie rezerwacji je unieważnia.
- Kod QR: jednorazowy, ważny 60 sekund, przypisany do obiektu i kierunku, w bazie tylko skrót.
- Rezerwacja zapisywana w transakcji z blokadą obiektu, co chroni przed zajęciem terminu przez dwie osoby naraz.
- Cena i rola nie są przyjmowane od aplikacji klienckiej.
- Konta demo z publicznym hasłem blokują start backendu w trybie produkcyjnym.

## Dane osobowe

System przechowuje imię, nazwisko, e-mail, rezerwacje i historię wejść. Historia (`access_events`) służy wyjaśnianiu zdarzeń, np. szkód na obiekcie. Obiekt widzą tylko MOSiR i dyrektor tej szkoły, a mieszkaniec widzi własne wpisy. Przed wdrożeniem trzeba ustalić czas przechowywania, podstawę prawną i informację dla użytkowników (RODO).

## Znane ograniczenia wersji hackathonowej

| Obszar     | Ograniczenie                                                             | Plan                                            |
| ---------- | ------------------------------------------------------------------------ | ----------------------------------------------- |
| Wejście    | NFC jest symulacją w aplikacji                                           | włączyć moduł natywny i sprawdzić na telefonach |
| Wejście    | kod QR nie dowodzi obecności; zdjęcie kodu można przesłać w ciągu 60 s   | krótsza ważność lub dodatkowe potwierdzenie     |
| Drzwi      | brak integracji z fizycznym zamkiem; decyzję widzi człowiek              | integracja z czytnikiem                         |
| Sesje      | trzymane w pamięci serwera, bez wygasania; restart wylogowuje            | trwałe sesje z terminem ważności                |
| Logowanie  | brak limitu prób; mała liczba iteracji PBKDF2                            | limit prób, mocniejsze ustawienia               |
| Transport  | lokalnie zwykłe HTTP                                                     | HTTPS przy wdrożeniu                            |
| Rezerwacje | serwer nie sprawdza pojemności obiektu ani tego, czy termin już minął    | dodać walidację                                 |
| Serie      | nie sprawdzają blokad w kalendarzu i nie używają blokady przed wyścigiem | wspólna logika z rezerwacjami                   |
| Kalendarz  | nowa blokada nie anuluje ani nie oznacza istniejących rezerwacji         | ostrzeżenie dla dyrektora                       |
| Dane       | katalog Lublina niezweryfikowany                                         | potwierdzenie ze szkołami                       |
