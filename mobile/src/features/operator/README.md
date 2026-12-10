# Ekran operatora wejścia (mobile)

Dla roli `SCHOOL_OPERATOR`. Pokazuje jednorazowy kod QR (60 s), który
mieszkaniec skanuje we własnej aplikacji, i wyświetla decyzję backendu
(ARCHITECTURE.md §8.7). Ekran nie używa aparatu, nie widzi poświadczenia ani
danych mieszkańca i sam o niczym nie decyduje.

## Działanie

1. „Pokaż kod na wejście/wyjście” → `POST /api/v1/access/challenges`.
2. QR zawiera `pgd-access:v1:<code>`; odliczanie 60 s od wysłania żądania.
3. Co 1 s `GET /api/v1/access/challenges/{challengeId}`.
4. `GRANTED`/`DENIED` → wynik i „Następna osoba”. `EXPIRED` → nowy kod.
5. Po 60 s kod znika; bez ostatecznego statusu przez kolejne 15 s ekran
   pokazuje, że wynik jest nieznany, i nie wydaje sam nowego kodu.

## Podłączenie (po M-001/M-002)

```tsx
import { OperatorScreen, canUseOperatorScreen } from './features/operator';

<OperatorScreen
  systemRole={session.role}                      // z istniejącego auth
  facility={{ id: facilityId, name: facilityName }}
  authorizedFetch={apiFetch}                     // wspólny klient, stała referencja
  exit={{ label: 'Wyloguj', onPress: logout }}
/>;
```

## Zależności

Do dodania przy zakładaniu `mobile/package.json`:
`npx expo install react-native-svg` i `npm i react-native-qrcode-svg`.
React Native nie ma wbudowanego rysowania QR, a własny koder byłby zbędnym
kodem; `react-native-qrcode-svg` generuje kod na urządzeniu (bez wysyłania go na
zewnątrz) i rysuje go przez `react-native-svg`. Aparat nie jest potrzebny na tym
ekranie. Testy są w formacie Jest (`jest-expo`).

## Ograniczenia

- NFC nie jest dostępne w tym przepływie; sposób jego działania jest
  nierozstrzygnięty. Stary skaner i symulacja są w commicie `35b8a27`.
- Kod dowodzi tylko, że ktoś widział go w ciągu 60 s. Zdjęcie przesłane osobie
  nieobecnej też zadziała, a operator nie widzi, kto wysłał zgłoszenie.
  Pokazuj kod jednej osobie naraz.
- „Wróć” przed decyzją porzuca podgląd; kod wygasa po stronie backendu.
- Źródło `facilityId` nie jest jeszcze ustalone.
