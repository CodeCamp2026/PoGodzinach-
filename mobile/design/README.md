# Projekt UI aplikacji mobilnej — Sport po dzwonku

Źródło: projekt na kanwasie Claude (9 ekranów + ikony). Styl: demo CodeCamp + kolory MOSiR Lublin.
Ten folder to **wzór do odwzorowania w React Native (Expo)**, nie kod do uruchomienia.

- `screens/*.dc.html` — każdy ekran jako HTML z inline style. Czytaj style jak specyfikację (odstępy, rozmiary, kolory, kolejność elementów). Składnia `{{...}}`, `<sc-for>`, `<sc-if>`, `<dc-import>` to tylko format projektu — wartości są w bloku `renderVals()` na dole pliku.
- `icons/*.svg` — 6 ikon typów obiektów (48×48), do przeniesienia na `react-native-svg`.

## Motyw (jeden plik: `src/components/ui/theme.ts`)

| Token | Wartość | Użycie |
|---|---|---|
| bg | `#FFFFFF` | tło ekranów |
| surface | `#F4F4F4` | plakietki, karty nieaktywne |
| border | `#E2E2E2` | ramki, linie |
| borderStrong | `#C9C9C9` | ramki pól i przycisków drugorzędnych |
| text | `#2E2F31` | tekst główny |
| textMuted | `#636466` | tekst drugi (szary MOSiR), nazwa aplikacji |
| iconInactive | `#8A8A8A` | nieaktywne ikony dolnego paska |
| green | `#8DC63F` | przyciski główne, wybrane filtry/sloty, pinezki — **tekst na nim `#2E2F31`, nigdy biały** |
| greenInk | `#4A7A1A` | zielony tekst na białym (ceny, godziny, aktywna zakładka) |
| greenSoft | `#EEF6E2` | tło plakietek, wolnych slotów, kafelków ikon |
| red | `#ED1C24` | tylko akcenty (pasek pod nagłówkiem, kropka w logo) |
| redStrong | `#C8161D` | czerwone tło z białym tekstem (ODMOWA) |
| radius | 12 przyciski/pola, 16 karty, 18 chipy, 50% kółka | |
| font | systemowy; tytuł ekranu 22 bold (nazwa aplikacji 22 extrabold `textMuted`), tekst 15–16, opisy 13–14 | |

## Wspólne elementy

- **Nagłówek** 60 px: tytuł po lewej, po prawej kółko konta 40 px (`surface`, ramka `border`, inicjał). Pod nagłówkiem **pasek 3 px: lewa połowa `red`, prawa `green`**. Ekrany podrzędne: strzałka wstecz 44×44 + tytuł 17 semibold.
- **Dolny pasek**: 3 zakładki **same ikony** (Mapa, Lista, Rezerwacje), 28 px, aktywna `greenInk` grubsza kreska, nieaktywne `iconInactive`. **Konto nie jest zakładką** — otwiera je kółko w nagłówku.
- **Przycisk główny**: `green`, tekst `text` 15–16 semibold, wys. 44–52, radius 12. Drugorzędny: biały, ramka `borderStrong`.
- **Chip filtra**: wys. 36, radius 18, ikona 20 + tekst 14 semibold; wybrany `green` z tekstem `text`, reszta biała z ramką `border`.
- **Plakietka**: `greenSoft` + `greenInk` 12–13 bold (np. „0,00 zł”, „Potwierdzona”); szara: `#E6E6E6` + `#3A3A3A`.
- **Ikona obiektu** (`FacilityIcon`, props `type`, `size`): kafelek 44×44 radius 12 `greenSoft` z ikoną 30. Mapowanie typów z API: `PITCH→pitch`, `POOL→pool`, `GYM→gym`, `COURT→court`, `HALL→hall` (jeśli backend ma taki typ), wszystko inne → `multi`.

## Ekrany → pliki w aplikacji

| Projekt | Plik w apce | Najważniejsze |
|---|---|---|
| Logowanie | `app/(auth)/login.tsx` (+ register w tym samym stylu) | kafelek 72 px `green` z dzwonkiem i czerwoną kropką, tytuł 28 extrabold `textMuted` |
| Main (Mapa) | `app/(user)/map.tsx` | mapa szara (OpenFreeMap positron przemalowany na szarości jak w demo), chipy na górze, pinezki 40 px białe z ramką `green` i ikoną 22, wybrana 54 px `green`; przycisk „moja okolica” 48 px; karta obiektu na dole (ikona, nazwa, szkoła, „0,00 zł”, najbliższy termin, przycisk „Zobacz obiekt”); podpis © OpenStreetMap · OpenFreeMap |
| Lista | `app/(user)/list.tsx` | chipy z ikonami, „N obiektów w Lublinie”, karty: kafelek ikony, nazwa, „typ · szkoła”, najbliższy termin `greenInk` |
| Szczegoly | `app/(user)/facility/[id]/index.tsx` | minimapa 150 px z pinezką-ikoną, tytuł 26, plakietki (typ z ikoną, pojemność, 0,00 zł), opis, lista adres/termin, przycisk „Zarezerwuj termin” |
| Rezerwacja | `app/(user)/facility/[id]/book.tsx` | 7 dni w siatce, sloty 4 kolumny 44 px; wolny = `greenSoft` + ramka `green` + tekst `greenInk`; wybrany = `green` + tekst `text`; zajęty = `#E6E6E6` + przekreślenie; niedostępny = `#FAFAFA` + przerywana ramka; legenda; przełącznik segmentowy Indywidualna/Grupowa; licznik uczestników −/+; podsumowanie „16:00–17:30 · 1 h 30 min · 0,00 zł” + przycisk |
| MojeRezerwacje | `app/(user)/reservations/index.tsx` | sekcje NADCHODZĄCE / ZAKOŃCZONE I ANULOWANE (13 bold `textMuted`), najbliższa karta z ramką `green` i przyciskiem „Pokaż kod wejścia”, przeszłe na `surface` |
| KodQR | `app/(user)/reservations/[id]/qr.tsx` | nazwa + termin, QR 260 w ramce 2 px `green` radius 20, „Pokaż ten kod operatorowi…”, plakietka „Kod ważny do …”, przycisk „Odśwież kod” |
| OperatorSkan | `app/(operator)/scan.tsx` (+ wybór obiektu w `index.tsx` w tym samym stylu) | nagłówek „Kontrola wejścia” + „Wyloguj”, pasek OBIEKT + „Zmień”, aparat na ciemnym tle z białymi narożnikami celownika i zieloną linią |
| OperatorWynik | wynik w `scan.tsx` (pełny ekran) | WEJŚCIE: tło `green`, tekst `text`, ikona ✓; WYJŚCIE: tło `textMuted`, tekst biały, ikona wyjścia; ODMOWA: tło `redStrong`, tekst biały, ikona ✕; tytuł 52 extrabold, przycisk „Skanuj dalej” biały |

## Zasady
- Kolory i rozmiary **tylko z `theme.ts`**, nigdy wpisane w ekranach.
- Bez animacji i gradientów. Cień tylko na kartach i przyciskach nad mapą.
- Przyciski min. 44 px wysokości, ikony-przyciski z `accessibilityLabel`.
- Dane na ekranach z API (nie z projektu). Teksty z projektu to wzór copy.
