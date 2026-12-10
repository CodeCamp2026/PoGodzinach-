# Ekran operatora wejścia (mobile)

Dla roli `SCHOOL_OPERATOR`. Skanuje QR i wysyła poświadczenie do
`POST /api/v1/access/verify` (ARCHITECTURE.md §8.7). Decyzję podejmuje backend.

## Podłączenie (po M-001/M-002)

```tsx
import { OperatorScreen, canUseOperatorScreen } from './features/operator';

<OperatorScreen
  systemRole={session.role}                      // z istniejącego auth
  facility={{ id: facilityId, name: facilityName }}
  authorizedFetch={apiFetch}                     // wspólny klient: adres API + sesja
  exit={{ label: 'Wyloguj', onPress: logout }}
  nfcSimulation={__DEV__}                        // tylko pokaz/development
/>;
```

- Zależności: `npx expo install expo-camera`; w `app.json` plugin `expo-camera`
  z polskim opisem `cameraPermission`.
- Testy są w formacie Jest (`jest-expo`).
- Bezpieczny obszar ekranu (safe area) zapewnia wspólna nawigacja.

## Ograniczenia

- Prawdziwego odczytu NFC nie ma. `nfcSimulation` wysyła ręcznie wpisane
  poświadczenie z `method: "NFC"`; domyślnie jest wyłączona.
- Kontrakt nie mówi, skąd operator bierze `facilityId`, ani jaki status HTTP ma
  odmowa (odmowę rozpoznajemy po kształcie odpowiedzi).
