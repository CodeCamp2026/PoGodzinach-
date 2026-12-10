# Aplikacja mobilna — Sport po dzwonku

Expo SDK 58 + React Native + TypeScript + expo-router. Mieszkańcy: mapa, rezerwacje, QR/NFC. Operator wejścia: skaner QR/NFC.

Aplikacja używa bibliotek natywnych (MapLibre, kamera, NFC, HCE), więc **nie działa w Expo Go** — potrzebny jest dev build (Android).

## Wymagania

- Node.js 20+ i npm
- Telefon z Androidem (NFC/HCE wymagają fizycznego urządzenia) albo emulator
- Do budowania lokalnego: Android Studio (SDK + JDK 17), do budowania w chmurze: konto Expo (EAS)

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

`EXPO_PUBLIC_USE_MOCKS=true` (tymczasowe, do pracy bez backendu) — klient API bierze odpowiedzi z `src/mocks/` zamiast z serwera. Logowanie dowolnym hasłem; e-mail z „operator” → operator, z „dyrektor”/„admin” → komunikat o panelu web, reszta → mieszkaniec. Przy prawdziwym backendzie: `false`.

Po zmianie `.env` zrestartuj `npx expo start`.

## Dev build na Androida (raz, i ponownie tylko po zmianie bibliotek natywnych / `app.json`)

Wariant A — lokalnie (telefon przez USB z włączonym debugowaniem USB albo uruchomiony emulator):

```bash
npx expo run:android
```

Wariant B — w chmurze EAS (bez Android Studio):

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
```

Po zakończeniu zainstaluj APK z linku/QR na telefonie.

## Uruchomienie (codziennie)

```bash
npx expo start --dev-client
```

Otwórz zainstalowaną aplikację „Sport po dzwonku” na telefonie i połącz się z serwerem (QR z terminala). Telefon i laptop muszą być w tej samej sieci.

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
  (operator)/         wyłącznie ekran skanera (scanner)
src/api/              client.ts (fetch + JWT + ApiError), types.ts, funkcje endpointów
src/auth/             kontekst sesji (token w expo-secure-store)
src/components/ui/    Button, Screen, Loading, ErrorMessage, EmptyState, TextField, theme
src/features/         logika i komponenty poszczególnych funkcji
src/mocks/            tymczasowe dane (// MOCK) — usuwane przed demo
plugins/              lokalne config pluginy (HCE, http do lokalnego backendu)
```

Importy z `src` przez alias `@/`, np. `import { api } from '@/api/client'`.
