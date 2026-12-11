# Rozwiązanie biznesowe

## Problem

Boiska, sale gimnastyczne i baseny szkolne bywają puste po zajęciach. Mieszkaniec nie ma jednego miejsca, w którym sprawdzi, co jest wolne i jak z tego skorzystać. Szkoła i MOSiR zarządzają terminami w rozproszony sposób, a udostępnienie obiektu obcym osobom wymaga kontroli, kto wchodzi.

## Rozwiązanie

Jedna platforma łączy trzy strony:

```mermaid
flowchart LR
    M["MOSiR<br/>dodaje szkoły i obiekty"] --> S["Szkoła<br/>udostępnia wolne godziny"]
    S --> R["Mieszkaniec<br/>rezerwuje za 0 zł"]
    R --> W["Wejście<br/>potwierdzone kodem QR"]
    W --> L["Historia wejść<br/>dla szkoły i MOSiR"]
```

## Wartość dla każdej strony

| Strona        | Co zyskuje                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------- |
| Mieszkaniec   | mapę obiektów w okolicy, widok wolnych godzin, bezpłatną rezerwację bez telefonów i pism                              |
| Szkoła        | pełną kontrolę nad tym, kiedy i co udostępnia; prostą rolę dla pracownika przy wejściu; ślad, kto korzystał z obiektu |
| MOSiR         | jeden rejestr obiektów w mieście i statystyki ich wykorzystania                                                       |
| Firmy i kluby | stałe terminy co tydzień, uzgadniane z dyrektorem                                                                     |

## Zasady biznesowe

- **Bezpłatnie.** Każda rezerwacja kosztuje 0,00 zł. Nie ma płatności online. Ekran „Płatność” w aplikacji potwierdza zamówienie na 0 zł i niczego nie pobiera.
- **Szkoła decyduje.** Termin jest zamknięty, dopóki ktoś go nie udostępni.
- **Prosta siatka czasu.** Kroki co 30 minut, rezerwacja trwa co najmniej 1 godzinę.
- **Dwa stany.** Termin jest dostępny albo niedostępny; powód można dopisać w notatce.
- **Bez podwójnych rezerwacji.** System sprawdza kolizje przy zapisie.
- **Grupy.** Organizator rezerwuje i podaje liczbę osób (od 2).
- **Firmy.** Nie mają własnych kont. Serię cykliczną tworzy dyrektor po uzgodnieniu warunków.
- **Operator ma minimum uprawnień.** Kontroluje wejście i niczego nie konfiguruje.

## Przykładowe miasto: Lublin

Dane demo to katalog 74 lokalizacji i 121 obiektów sportowych z Lublina. Są informacyjne i oznaczone jako **niezweryfikowane**; przed wdrożeniem szkoły muszą je potwierdzić. Katalog nie zawiera wolnych terminów.

## Możliwy rozwój po hackathonie

- pilotaż z kilkoma szkołami i weryfikacja danych katalogu,
- zapraszanie uczestników grupy i osobne kody wejścia,
- prawdziwe NFC i integracja z zamkiem lub czytnikiem przy drzwiach,
- powiadomienia o rezerwacjach i odwołaniach,
- opinie i podpowiedzi obiektów w okolicy.
