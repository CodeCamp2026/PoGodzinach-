# Działanie aplikacji

## Cała ścieżka

```mermaid
flowchart TD
    A["MOSiR: dodaje placówkę i obiekty"] --> B["MOSiR: generuje token dyrektora"]
    B --> C["Dyrektor: aktywuje konto"]
    C --> D["Dyrektor: ustawia dostępność"]
    C --> E["Dyrektor: nadaje rolę operatora"]
    D --> F["Mieszkaniec: rezerwuje termin"]
    E --> G["Operator: pokazuje kod QR"]
    F --> H["Mieszkaniec: skanuje kod"]
    G --> H
    H --> I["Serwer: decyzja i zapis wejścia"]
```

## MOSiR (panel web)

Zakładki:

- **Pulpit**: wykorzystanie obiektów w wybranym okresie.
- **Placówki**: dodawanie i edycja szkół, generowanie tokenu dla dyrektora.
- **Obiekty**: dodawanie, edycja i dezaktywacja obiektów; położenie można wyszukać po adresie.
- **Logi wejść**: kto i kiedy wchodził na wybrany obiekt.
- **Mapa**: placówki i obiekty na mapie z filtrami.

MOSiR może też wejść do panelu dowolnej szkoły z uprawnieniami dyrektora.

## Dyrektor (panel web)

1. Otrzymuje od MOSiR jednorazowy token (ważny 48 godzin), przekazany poza systemem.
2. Na ekranie aktywacji podaje token, e-mail, imię, nazwisko i własne hasło.
3. W panelu swojej szkoły ma:
   - **Pulpit** ze statystykami,
   - **Obiekty sportowe** (podgląd i dodawanie),
   - **Kalendarz dostępności**: przedziały dostępne i niedostępne; można też wprowadzić tygodniowy plan lekcji (ręcznie lub z pliku CSV) i po zatwierdzeniu zamienić go w blokady,
   - **Rezerwacje** z możliwością anulowania,
   - **Logi wejść**,
   - **Operatorzy wejścia**: nadanie roli istniejącemu kontu po e-mailu i jej odebranie,
   - **Rezerwacje firmowe**: seria w wybrany dzień tygodnia w zadanym okresie. Jeśli choć jeden termin koliduje z inną rezerwacją, seria nie powstaje, a system pokazuje kolidujące daty.

## Mieszkaniec (aplikacja mobilna)

1. Rejestruje się lub loguje.
2. Wybiera obiekt na **mapie** albo z **listy**.
3. Przechodzi przez rezerwację: rodzaj wejścia (indywidualne lub grupa), termin, podsumowanie, dane, potwierdzenie za 0 zł, gotowy bilet.
4. W **Moich rezerwacjach** widzi bilety i historię swoich wejść, może anulować rezerwację.
5. Na miejscu otwiera rezerwację i skanuje kod pracownika.

## Operator wejścia (aplikacja mobilna)

1. Wybiera obiekt i kierunek: wejście albo wyjście.
2. Pokazuje jednorazowy kod QR, ważny 60 sekund. Po tym czasie pojawia się nowy.
3. Po zeskanowaniu widzi zgodę lub odmowę. Nie widzi panelu zarządzania.

## Wejście kodem QR

```mermaid
sequenceDiagram
    participant O as Operator
    participant S as Serwer
    participant M as Mieszkaniec
    O->>S: utwórz kod (obiekt, kierunek)
    S-->>O: jednorazowy kod, 60 s
    O->>M: pokazuje kod QR
    M->>S: kod i poświadczenie rezerwacji
    S->>S: sprawdza właściciela, status, czas i obiekt
    S-->>M: zgoda lub odmowa
    O->>S: pyta o wynik
    S-->>O: zgoda lub odmowa
```

Kod pokazuje pracownik, a skanuje mieszkaniec. O wpuszczeniu decyduje wyłącznie serwer. Wejść można od 15 minut przed rezerwacją do 15 minut po jej końcu.

## NFC (zbliżenie telefonów)

W obecnej wersji NFC w aplikacji jest **symulacją interfejsu**: po 5 sekundach pojawia się komunikat „Bilet prawidłowy” bez udziału serwera i bez odczytu telefonu. Pokazuje, jak ma wyglądać obsługa.

W repozytorium jest też natywny moduł dla Androida (telefon mieszkańca udaje kartę, telefon operatora ją czyta) oraz obsługa weryfikacji po stronie serwera. Moduł jest wyłączony przełącznikiem `NFC_DEMO` w `mobile/src/features/access/nfcDemo.tsx` i nie był potwierdzony na urządzeniach. Działający sposób wejścia to QR.
