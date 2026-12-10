# Struktura repozytorium

**Cel:** szkielet katalogów pod backend, aplikację mobilną i panel web, zgodny z `ARCHITECTURE.md`.

**Zakres:** foldery, README w każdej części, `.gitignore`, `.env.example`.
**Poza zakresem:** inicjalizacja Expo/Gradle/web, zależności, kod.

## Podejścia

- **A. Sam szkielet (wybrane):** nie wymaga decyzji o frameworkach; nic się jeszcze nie uruchamia.
- **B. Działające projekty:** od razu uruchamialne, ale wymaga wyboru frameworka backendu i weba (B-001, M-001, W-001).

## Decyzje wykonawcze

- Pakiet Kotlin `pl.pogodzinach` (od nazwy repo).
- Puste katalogi trzymane przez `.gitkeep`.
- Układ `mobile` może zostać dopasowany przy M-001 (np. katalog `app/` dla Expo Router).
