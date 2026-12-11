# Plan projektu

## Cel wersji pokazowej

Przejść całą drogę na działającym systemie: MOSiR dodaje obiekt, dyrektor udostępnia godziny, mieszkaniec rezerwuje, operator potwierdza wejście.

## Zakres

| W zakresie                                               | Poza zakresem                       |
| -------------------------------------------------------- | ----------------------------------- |
| konta i cztery role                                      | płatności                           |
| placówki, obiekty, mapa                                  | pełne konta firm                    |
| dostępność i rezerwacje indywidualne, grupowe, cykliczne | opinie i rekomendacje               |
| wejście i wyjście kodem QR                               | sterowanie fizycznym zamkiem        |
| panel MOSiR i szkoły, aplikacja mobilna                  | publikacja w sklepach z aplikacjami |

## Etapy

```mermaid
flowchart LR
    E1["1. Założenia<br/>PRD i architektura"] --> E2["2. Backend<br/>i baza"]
    E2 --> E3["3. Panel web<br/>i aplikacja mobilna"]
    E3 --> E4["4. Integracja<br/>z prawdziwym API"]
    E4 --> E5["5. Dane demo<br/>i dopracowanie"]
    E5 --> E6["6. Pilotaż<br/>w szkołach"]
```

Etapy 1–5 to prace hackathonowe, etap 6 to dalszy plan. Frontendy powstawały równolegle z backendem na danych testowych, a potem zostały podłączone do API.

## Stan prac

| Obszar                                               | Stan                  |
| ---------------------------------------------------- | --------------------- |
| Konta, role, aktywacja dyrektora                     | gotowe                |
| Placówki, obiekty, mapa                              | gotowe                |
| Dostępność i rezerwacje                              | gotowe                |
| Serie firmowe                                        | gotowe                |
| Wejście i wyjście QR                                 | gotowe w kodzie       |
| Historia wejść                                       | gotowe                |
| Statystyki (dodatek ponad pierwotny zakres)          | gotowe                |
| Import planu lekcji (dodatek ponad pierwotny zakres) | gotowe w panelu       |
| NFC                                                  | symulacja w aplikacji |
| Test całości na telefonach                           | do potwierdzenia      |

„Gotowe” oznacza, że funkcja jest w kodzie; nie zastępuje pełnego testu całości.

## Testy

Stan na 11.12.2026, wersja `df68f91`:

| Sprawdzenie                | Wynik             |
| -------------------------- | ----------------- |
| Testy jednostkowe backendu | 63 z 63 zaliczone |
| Testy panelu web           | 66 z 66 zaliczone |
| Budowanie panelu web       | udane             |

Nie ma jeszcze automatycznych testów integracyjnych z bazą ani testów całej ścieżki.

## Ryzyka

| Ryzyko                             | Jak mu przeciwdziałamy                                  |
| ---------------------------------- | ------------------------------------------------------- |
| Szkoły nie uzupełniają dostępności | plan lekcji z pliku CSV, prosty kalendarz               |
| Nieaktualne dane o obiektach       | oznaczenie „niezweryfikowane”, weryfikacja przez szkołę |
| Nadużycia lub szkody               | konto na osobę, historia wejść, anulowanie rezerwacji   |
| Brak pracownika przy wejściu       | w dalszym etapie czytnik i zamek                        |

## Dalsze kroki

1. Testy całej ścieżki na telefonach i testy z bazą.
2. Zamknięcie ograniczeń z [dokumentu o bezpieczeństwie](04-bezpieczenstwo.md).
3. Prawdziwe NFC.
4. Wdrożenie z HTTPS i kopiami zapasowymi bazy.
5. Pilotaż w kilku szkołach z MOSiR.
