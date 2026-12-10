# Sport po dzwonku — PRD

> Wersja: 0.1 (robocza, hackathon)
> Status: założenia projektowe zebrane; część decyzji wymaga potwierdzenia z MOSiR/organizatorami.

## 1. Streszczenie produktu

**Sport po dzwonku** to platforma umożliwiająca udostępnianie mieszkańcom szkolnych obiektów sportowych poza godzinami ich wykorzystania przez szkołę. System składa się z aplikacji mobilnej dla mieszkańców oraz panelu webowego dla MOSiR i placówek szkolnych.

Platforma łączy:
- katalog i mapę szkolnych obiektów sportowych,
- zarządzanie dostępnością obiektów,
- rezerwacje indywidualne i grupowe,
- obsługę rezerwacji cyklicznych uzgadnianych przez firmę z dyrektorem,
- kontrolę wejścia i wyjścia przez jednorazowy QR pokazywany przez pracownika oraz NFC HCE Android→Android z fallbackiem QR.

Wszystkie rezerwacje w zakresie projektu mają cenę **0,00 zł**. System nie obsługuje płatności.

## 2. Problem

Szkolna infrastruktura sportowa (np. boiska, baseny i sale gimnastyczne) może być niewykorzystana poza zajęciami szkolnymi. Mieszkańcy nie mają jednego, wygodnego miejsca, w którym sprawdzą:
- jakie obiekty są dostępne,
- gdzie się znajdują,
- w jakich godzinach można z nich skorzystać,
- jak zarezerwować termin i uzyskać dostęp do obiektu.

Zarządzanie dostępnością jest rozproszone, a fizyczne udostępnianie obiektów wymaga kontroli.

## 3. Cele

1. Udostępnić mieszkańcom mapę szkolnych obiektów sportowych.
2. Umożliwić przeglądanie dostępności i rezerwowanie terminów.
3. Dać MOSiR centralny panel zarządzania placówkami i obiektami.
4. Umożliwić szkołom samodzielne zarządzanie harmonogramem.
5. Pozwolić dyrektorowi delegować ograniczone uprawnienia pracownikom.
6. Zapewnić kontrolowany dostęp do obiektu za pomocą kodu QR.
7. Obsłużyć rezerwacje grupowe i rezerwacje cykliczne tworzone przez dyrektora na rzecz firm.

## 4. Użytkownicy i role

### 4.1 MOSiR — administrator główny
- Dodaje i edytuje placówki oraz obiekty.
- Nadaje dyrektorom dostęp do placówek, np. przez jednorazowy token aktywacyjny.
- Ma uprawnienia administracyjne do całego systemu.
- Może zarządzać lub awaryjnie blokować obiekty.
- Statystyki i raporty są funkcją **nice-to-have**, nie warunkiem MVP.

### 4.2 Dyrektor szkoły — administrator placówki
- Zarządza dostępnością obiektów swojej placówki.
- Dodaje blokady i zajętość obiektów.
- Zarządza rezerwacjami dotyczącymi swojej placówki.
- Nadaje i odbiera uprawnienia pracownikom.
- Tworzy rezerwacje cykliczne dla firm po wcześniejszym uzgodnieniu warunków z firmą.

### 4.3 Pracownik szkoły / operator wejścia
To celowo bardzo ograniczona rola. Pracownik **nie otrzymuje pełnego panelu zarządzania szkołą**.
- Otwiera dedykowany ekran i wyświetla jednorazowy kod QR na wejście lub wyjście.
- Na obsługiwanym Androidzie może wybrać czytnik NFC i odczytać cyfrową kartę mieszkańca.
- Odczytuje decyzję backendu; nie skanuje kodu QR mieszkańca. W NFC jego telefon czyta cyfrową kartę HCE i przekazuje credential backendowi.
- W trybie NFC odczytuje poświadczenie HCE, które aplikacja wysyła do backendu; nie decyduje o dostępie.
- Nie zarządza harmonogramem, obiektami, użytkownikami ani rezerwacjami.
- Nie ma dostępu do raportów ani ustawień placówki.

### 4.4 Użytkownik / mieszkaniec
- Wyszukuje obiekty na mapie i liście.
- Sprawdza dostępność.
- Tworzy rezerwacje indywidualne lub grupowe.
- Skanuje w swojej aplikacji kod QR pracownika, aby potwierdzić wejście lub wyjście swoją rezerwacją.
- Na Androidzie może przygotować kartę HCE i przyłożyć telefon do telefonu operatora.
- Zarządza swoimi rezerwacjami.

### 4.5 Firma
Firma uzgadnia z dyrektorem stałe terminy korzystania z obiektu. W MVP rezerwację w systemie tworzy dyrektor. Konto firmy i samodzielne zarządzanie serią nie są wymagane.

## 5. Zakres MVP

### 5.1 Panel MOSiR
- Logowanie administratora.
- Dodawanie, edycja i dezaktywacja placówek.
- Dodawanie, edycja i dezaktywacja obiektów przypisanych do placówek.
- Przypisywanie dyrektora do placówki / generowanie tokenu aktywacyjnego.
- Podstawowy podgląd danych systemu.
- Statystyki i rozbudowane raporty: poza MVP (nice-to-have).

### 5.2 Panel szkoły
- Aktywacja konta dyrektora jednorazowym tokenem.
- Ustawienie własnego hasła.
- Lista obiektów placówki.
- Ręczne ustawianie dostępności i niedostępności w kalendarzu.
- Dodawanie blokad na wybrane daty i godziny.
- Podgląd i obsługa rezerwacji.
- Nadawanie pracownikom ograniczonej roli operatora wejścia.
- Tworzenie rezerwacji cyklicznych dla firm.

### 5.3 Aplikacja mobilna
- Mapa obiektów z lokalizacją.
- Lista obiektów i podstawowe filtrowanie.
- Szczegóły obiektu.
- Kalendarz dostępności.
- Rezerwacja indywidualna.
- Rezerwacja grupowa z określeniem liczby uczestników.
- Lista i szczegóły własnych rezerwacji.
- Skanowanie kodu QR pracownika i zgłoszenie wejścia/wyjścia z własnym poświadczeniem rezerwacji.

### 5.4 Kontrola dostępu
- Dedykowany ekran operatora wyświetlający jednorazowy kod QR ważny 60 sekund i wynik weryfikacji.
- Alternatywny przepływ Android HCE: telefon mieszkańca jako karta, telefon operatora jako czytnik ISO-DEP/APDU.
- NFC nie przenosi danych osobowych ani rezerwacji; aplikacja używa wyłącznie nieprzezroczystego tokenu dostępu.
- iOS HCE jest wyłączone w MVP; brak HCE, brak NFC i Expo Go kierują do QR.
- Weryfikacja uprawnienia przez backend.
- Rozróżnienie wejścia i wyjścia.
- W MVP fizyczny zamek/czytnik może być symulowany; interfejs i przepływ powinny odpowiadać docelowemu procesowi.

### 5.5 Rezerwacje
- Rezerwacje indywidualne.
- Rezerwacje grupowe.
- Rezerwacje cykliczne dla firm tworzone przez dyrektora.
- Wszystkie rezerwacje mają cenę 0,00 zł.
- Brak integracji płatniczej i brak modułu płatności.

## 6. Zasady biznesowe

### 6.1 Dostępność
- Obiekt ma tylko dwa statusy dostępności: **DOSTĘPNY** albo **NIEDOSTĘPNY**.
- Nie wprowadzamy osobnych statusów typu „zajęty przez szkołę”, „wynajęty”, „w remoncie” itp. w modelu dostępności MVP. Powód niedostępności może być opcjonalną notatką.
- Dostępność ustawia się osobno dla każdego obiektu.
- Harmonogram jest ustawiany ręcznie przez uprawnioną osobę.
- Automatyczne generowanie wolnych terminów na podstawie planu lekcji jest poza zakresem MVP.
- Import CSV dla MOSiR oraz inteligentne przetwarzanie planów są rozważane jako rozwój, nie MVP.

### 6.2 Siatka czasu
- Godziny rozpoczynają się od **06:00?** — do potwierdzenia; na tablicy zapisano „start: 14h”, dlatego roboczo przyjmujemy start kalendarza od **14:00**.
- Krok siatki: **30 minut**.
- Minimalny czas pojedynczej rezerwacji: **1 godzina** (co najmniej dwa sąsiadujące sloty po 30 minut).
- Rezerwacja może obejmować kolejne sloty po 30 minut.
- Zakres godzin działania kalendarza powinien być konfigurowalny; wartość 14:00 jest roboczą decyzją z notatek zespołu, nie uniwersalną godziną dla wszystkich obiektów.

### 6.3 Rezerwacje
- Cena każdej rezerwacji: 0,00 zł.
- Nie pobieramy płatności.
- Rezerwacja nie może kolidować z inną potwierdzoną rezerwacją ani blokadą niedostępności.
- Weryfikacja i zapis rezerwacji muszą być zabezpieczone przed równoczesnym zajęciem tego samego terminu.
- Rezerwacja grupowa zapisuje organizatora i liczbę uczestników.
- Dyrektor tworzy serię rezerwacji firmowej po uzgodnieniu terminów z firmą.
- Każde wystąpienie serii powinno być osobnym terminem rezerwacji powiązanym z serią.

### 6.4 Uprawnienia
- Dyrektor może nadawać i odbierać uprawnienia pracownikom.
- Pracownik ma wyłącznie dostęp do ekranu kontroli QR/NFC i wyniku weryfikacji.
- Pracownik nie może sam sobie rozszerzyć uprawnień.
- Uprawnienia pracownika są ograniczone do konkretnej placówki/obiektu.

### 6.5 Kontrola dostępu (QR)
- Pracownik wyświetla kod QR (challenge): losowy, jednorazowy, ważny 60 sekund, powiązany z obiektem i kierunkiem (wejście/wyjście).
- Mieszkaniec skanuje go i wysyła do backendu razem z własnym poświadczeniem rezerwacji; decyzję podejmuje backend.
- Krótkotrwały stan challenge nie jest historią wejść i jest usuwany po wygaśnięciu.
- Token dostępu jest losowy, trudny do odgadnięcia i weryfikowany po stronie backendu.
- Token jest powiązany z konkretną rezerwacją i uprawnionym uczestnikiem lub organizatorem.
- Token ma ograniczone okno czasowe.
- Anulowanie rezerwacji unieważnia powiązane uprawnienia.
- Weryfikacja musi rozróżniać wejście i wyjście.
- Nie przechowujemy tabeli `access_logs` — zgodnie z decyzją zespołu upraszczamy model danych. W razie wymogu audytu należy wrócić do tej decyzji.

### 6.6 Kontrola dostępu (NFC)
- Android użytkownika emuluje kartę przez HCE; Android operatora odczytuje credential przez ISO-DEP/APDU.
- Credential NFC jest losowym tokenem dostępu, bez danych osobowych, rezerwacji i identyfikatora obiektu. Jest aktywny w aplikacji najwyżej 60 sekund i na jeden odczyt.
- Backend weryfikuje credential i obiekt przez istniejący kontrakt NFC; aplikacja operatora pokazuje wyłącznie odpowiedź backendu.
- iOS i urządzenia bez wymaganej funkcji NFC używają przepływu QR. HCE na iOS pozostaje poza zakresem do czasu potwierdzenia entitlementu Apple.

## 7. Poza zakresem MVP

- Płatności online — wszystkie rezerwacje są bezpłatne.
- Automatyczne generowanie dostępności na podstawie planu lekcji.
- Inteligentne rekomendacje obiektów.
- Import pliku CSV dla MOSiR.
- Rozbudowane statystyki i raporty.
- System ocen/opinii.
- Pełne konto firmy i samodzielne zarządzanie rezerwacjami przez firmę.
- Produkcyjne sterowanie fizycznymi zamkami — demo może symulować wynik.
- Tabela `access_logs`.

## 8. Kryteria akceptacji MVP

1. Administrator MOSiR może utworzyć placówkę i przypisać do niej obiekt.
2. Dyrektor może aktywować konto tokenem i ustawić hasło.
3. Dyrektor może ustawić dostępność/niedostępność obiektu w siatce 30-minutowej.
4. System nie pozwala utworzyć rezerwacji krótszej niż 60 minut.
5. Użytkownik widzi na mapie obiekty i ich dostępne terminy.
6. Użytkownik może utworzyć rezerwację za 0,00 zł.
7. Użytkownik może utworzyć rezerwację grupową i podać liczbę uczestników.
8. Dyrektor może utworzyć cykliczne terminy dla firmy; system wykrywa kolizje.
9. Dyrektor może nadać pracownikowi rolę operatora wejścia.
10. Operator widzi wyłącznie ekran kontroli QR/NFC i wynik backendu.
11. Backend przyznaje lub odrzuca dostęp na podstawie challenge, rezerwacji, czasu i tokenu.
12. Nie istnieje tabela `access_logs` w schemacie MVP.

## 9. Otwarte kwestie do potwierdzenia

- Czy okno rezerwacji ma zaczynać się od 14:00 dla wszystkich obiektów, czy jest konfigurowalne per obiekt?
- Jak szerokie jest okno czasowe ważności poświadczenia rezerwacji przed i po rezerwacji?
- Czy jeden kod grupowy wystarczy, czy każdy uczestnik musi mieć osobny kod? Rekomendacja: osobne tokeny uczestników, ale można uprościć demo.
- Czy rezerwacje firmowe wymagają danych kontaktowych firmy i osoby odpowiedzialnej?
- Czy aplikacja uzyska wymagane uprawnienie Apple HCE dla wybranego use case? Do czasu przyznania entitlementu iOS korzysta z QR.
- Czy organizatorzy hackathonu wymagają 15-minutowej blokady tymczasowej? Przy cenie 0,00 zł nie ma płatności, więc należy potwierdzić, czy wymóg nadal ma zastosowanie.
