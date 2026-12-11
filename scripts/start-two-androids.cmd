@echo off
rem Dwa telefony Android: dev build z mapa (domyslnie) albo Expo Go bez mapy (--go).
rem Uzycie: scripts\start-two-androids.cmd [--go] [--rebuild] [--one] [--port 8082]
where node >nul 2>nul || (
  echo Nie znaleziono Node.js. Zainstaluj Node.js LTS i uruchom ponownie.
  exit /b 1
)
node "%~dp0two-androids.mjs" %*
