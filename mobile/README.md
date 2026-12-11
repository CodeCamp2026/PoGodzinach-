# Aplikacja mobilna — Sport po dzwonku

Expo SDK 58 + React Native + TypeScript + expo-router. Mieszkańcy: mapa, rezerwacje, kod QR. Operator wejścia: kod QR dla mieszkańca albo odczyt NFC.

Mapa (MapLibre) wymaga dev builda. W Expo Go działa wszystko poza mapą (zamiast niej komunikat; lista obiektów działa). Wejście i wyjście: pracownik pokazuje jednorazowy kod QR (60 s), mieszkaniec go skanuje. Na Androidzie z dev buildem także NFC (patrz niżej).

## NFC (tylko Android, tylko zbudowana aplikacja)

Własny moduł `modules/pogodzinach-nfc`: telefon mieszkańca emuluje kartę (HCE, AID `F05047445A414343`), telefon operatora czyta ją przez ISO-DEP. Karta działa do 60 s po naciśnięciu „Użyj NFC”, na odblokowanym ekranie i na jeden odczyt. W Expo Go i na iPhonie aplikacja pokazuje, że trzeba użyć QR. Po dodaniu lub zmianie modułu potrzebny jest nowy build.

HCE na iOS nie jest częścią tego builda. Apple udostępnia HCE po przyznaniu entitlementu dla kwalifikowanych use case’ów; device-to-device wymaga m.in. organizacji z EOG oraz wykazania prawa i wymaganych zgód regulacyjnych. Do czasu potwierdzenia kwalifikacji aplikacja iPhone używa QR. Android HCE wymaga funkcji `HostApduService` i sprawdzenia obsługi HCE przez urządzenie; Expo Go nie ładuje własnego kodu natywnego.

Dokumentacja platform: [Android HCE](https://developer.android.com/develop/connectivity/nfc/hce), [Apple HCE i warunki entitlementu](https://developer.apple.com/support/hce-transactions-in-apps/), [Expo: własny kod natywny](https://docs.expo.dev/workflow/customizing/).

## Wymagania

- Node.js 20+ i npm
- Telefon z Androidem lub iPhone (skaner QR wymaga aparatu)
- Konto Expo (build w chmurze EAS) — Android Studio nie jest potrzebne

## Instalacja

```bash
cd mobile
npm install
cp .env.example .env
```

W `.env` ustaw adres backendu widoczny z telefonu (IP laptopa w tej samej sieci Wi-Fi, bez `/api/v1`):

```
EXPO_PUBLIC_API_URL=http://192.168.1.23:8080
```

## Dwa telefony Android z mapą — jedna komenda

Wymaga: Node.js 20+, backendu na laptopie (`./start.sh` albo `docker compose up -d`), Android Studio
(Android SDK: Platform 37, Build-Tools 37, NDK 27.1, CMake 3.22 — SDK Manager) i dwóch telefonów
z włączonym debugowaniem USB (kabel) albo bezprzewodowym (`adb pair` + `adb connect`).

```bash
scripts/start-two-androids.sh          # macOS / Linux
scripts\start-two-androids.cmd         # Windows
```

Skrypt (`scripts/two-androids.mjs`) za każdym razem:
1. bierze dwa różne, autoryzowane telefony (ten sam telefon po USB i Wi-Fi liczy raz),
2. sprawdza backend `http://127.0.0.1:8080/health`,
3. buduje dev build z MapLibre, jeśli go brak (`mobile/android`, `assembleDebug` dla ABI telefonów; pierwszy raz 5–20 min),
4. instaluje ten sam APK na obu telefonach,
5. ustawia `adb reverse` dla Metro i backendu — aplikacja łączy się z `http://localhost:8080`,
   więc **nie trzeba IP laptopa ani reguł zapory**, a stare IP z `mobile/.env` jest ignorowane,
6. odmawia startu, gdy port Metro (8082) zajmuje stare Expo — zamknij je Ctrl+C,
7. startuje świeże Metro (`--clear`) i otwiera aplikację na obu telefonach.

Opcje: `--rebuild` (nowy APK po zmianie bibliotek natywnych/`app.json`), `--one` (jeden telefon),
`--port 8083`, `--backend-port 8080`, `--go` (Expo Go — awaryjnie, **bez mapy i NFC**).

Błąd „No development build (pl.pogodzinach.mobile) for this project is installed” znaczy, że na telefonie
nie ma dev builda, a Metro wystartowało w trybie `--dev-client` (np. `npm start` + klawisz `a`).
Skrypt powyżej instaluje dev build przed otwarciem. Jeśli na telefonie był build z EAS (inny podpis),
skrypt go odinstaluje i zainstaluje lokalny.

## Skrót (EAS, bez Android Studio)

```bash
npx eas-cli@latest build --profile development --platform android   # raz: APK z dev clientem
# zainstaluj APK z linku na telefonie
npx expo start --dev-client                                         # codziennie: serwer JS
# w aplikacji na telefonie zeskanuj QR z terminala
```

## Dev build na Androida przez EAS (bez Android Studio)

Build robi się raz — ponownie tylko po zmianie bibliotek natywnych, pluginów albo `app.json`. Zmiany w kodzie TS/TSX nie wymagają nowego builda.

1. Załóż darmowe konto na https://expo.dev i zaloguj się w terminalu (w folderze `mobile/`):
   ```bash
   npx eas-cli@latest login
   ```
2. Zbuduj APK z dev clientem (profil `development` z `eas.json`):
   ```bash
   npx eas-cli@latest build --profile development --platform android
   ```
   - Przy pierwszym buildzie EAS zapyta o utworzenie projektu (odpowiedz „Y”) i dopisze `extra.eas.projectId` do `app.json` — zacommituj tę zmianę.
   - Zapyta też o keystore Androida — wybierz wygenerowanie nowego.
   - Build trwa ok. 10–20 min w chmurze; EAS buduje tylko pliki śledzone przez git (`.env` nie jest potrzebny do builda).
3. Po zakończeniu otwórz na telefonie link/QR z terminala (albo z https://expo.dev → Builds), pobierz APK i zainstaluj (zezwól na instalację z nieznanych źródeł).

Alternatywa z Android Studio: `npx expo run:android` (telefon przez USB z debugowaniem USB).

## Uruchomienie z dev clientem (codziennie)

1. Laptop i telefon w tej samej sieci Wi-Fi. W `mobile/.env` ustaw `EXPO_PUBLIC_API_URL` (IP laptopa).
2. Na laptopie:
   ```bash
   npx expo start --dev-client
   ```
3. Na telefonie otwórz zainstalowaną aplikację „Sport po dzwonku” i zeskanuj QR z terminala albo wybierz serwer z listy.
   Jeśli telefon nie widzi serwera (sieć szkolna/hackathonowa blokuje ruch między urządzeniami): `npx expo start --dev-client --tunnel`.

Po zmianie `.env` zrestartuj `npx expo start` (z opcją `-c`, żeby wyczyścić cache).

## Expo Go (bez builda — najprostsze)

Działa na Androidzie i iPhonie z aplikacją **Expo Go** ze sklepu (wersja dla SDK 58). Mapa (MapLibre) to moduł natywny spoza Expo Go — w Expo Go zamiast mapy jest komunikat, reszta aplikacji działa: logowanie, lista i szczegóły obiektów, rezerwacje, wejście kodem QR (bez NFC).

1. Laptop i telefon w tej samej sieci Wi-Fi, `mobile/.env` ustawiony.
2. Na laptopie:
   ```bash
   npx expo start --go        # albo: npm run go
   ```
   Z katalogu głównego: `./start.sh --expo-go` (samo `./start.sh` i `npm start` uruchamiają tryb dev build, którego Expo Go nie otworzy).
3. Android: w Expo Go „Scan QR code”. iPhone: zeskanuj QR aparatem i otwórz w Expo Go.
   Gdy telefon nie widzi laptopa: `npx expo start --go --tunnel`.

## iPhone przez Xcode (plan B, darmowe konto Apple)

Wymaga Maca z Xcode i kabla USB. Działa cała aplikacja, w tym mapa i skaner QR.

1. Na Macu, w `mobile/`:
   ```bash
   npm install
   cp .env.example .env   # ustaw EXPO_PUBLIC_API_URL
   npx expo run:ios --device
   ```
   Wybierz podłączonego iPhone'a z listy. Na iPhonie włącz Tryb dewelopera (Ustawienia → Prywatność i ochrona → Tryb dewelopera), jeśli Xcode o to poprosi.
2. Jeśli build zatrzyma się na podpisywaniu: otwórz `ios/*.xcworkspace` w Xcode → target aplikacji → **Signing & Capabilities** → zaznacz „Automatically manage signing” → Team: **Personal Team** (Twoje Apple ID). Gdy bundle ID `pl.pogodzinach.mobile` jest zajęty, zmień go tam na unikalny (np. z dopiskiem swojego imienia). Potem ponownie `npx expo run:ios --device`.
3. Na iPhonie: **Ustawienia → Ogólne → VPN i urządzenia** → Twoje Apple ID → **Zaufaj**. Otwórz aplikację.
4. Kolejne uruchomienia bez budowania: `npx expo start --dev-client` i otwarcie aplikacji na iPhonie. Aplikacja z darmowego konta działa 7 dni.

## Sprawdzanie kodu

```bash
npx tsc --noEmit
npx expo-doctor
```

## Struktura

```
app/                  ekrany (expo-router)
  _layout.tsx         AuthProvider + ochrona grup tras wg roli
  index.tsx           start: GET /auth/me → przekierowanie wg roli
  (auth)/             logowanie, rejestracja
  (user)/             zakładki mieszkańca: map, list, reservations, account; facility/[id]
  (operator)/         wybór obiektu i kontrola wejścia (QR / NFC)
src/api/              client.ts (fetch + JWT + ApiError), types.ts, funkcje endpointów
src/auth/             kontekst sesji (token w expo-secure-store)
src/components/ui/    Button, Screen, Loading, ErrorMessage, EmptyState, TextField, theme
src/features/         logika i komponenty poszczególnych funkcji
plugins/              lokalny config plugin (http do lokalnego backendu na Androidzie)
modules/              lokalny moduł natywny NFC (Android)
```

Importy z `src` przez alias `@/`, np. `import { api } from '@/api/client'`.
