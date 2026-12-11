@echo off
setlocal EnableExtensions EnableDelayedExpansion

rem Start one Expo Go/Metro session and open it on all connected Android devices.
rem Usage: scripts\start-two-androids.cmd <laptop-ip>

set "ROOT=%~dp0.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"
set "MOBILE=%ROOT%\mobile"
set "METRO_PORT=8082"
set "HOST_IP=%~1"

if not defined HOST_IP set /p "HOST_IP=Podaj IP laptopa w Wi-Fi (np. 192.168.0.197): "
if not defined HOST_IP (
  echo Brak IP laptopa.
  exit /b 1
)

where adb >nul 2>nul || (
  echo Nie znaleziono adb w PATH. Dodaj katalog platform-tools do PATH.
  exit /b 1
)
where npx >nul 2>nul || (
  echo Nie znaleziono npx. Zainstaluj Node.js i uruchom ponownie.
  exit /b 1
)

rem Pobierz liste gotowych urzadzen prosto z adb (status "device").
set "DEVICE_COUNT=0"
for /f "skip=1 tokens=1,2" %%A in ('adb devices') do (
  if /i "%%B"=="device" (
    set /a DEVICE_COUNT+=1 >nul
    set "ADB_DEVICE_!DEVICE_COUNT!=%%A"
  )
)

if !DEVICE_COUNT! EQU 0 (
  echo Nie wykryto zadnego podlaczonego telefonu.
  echo Sparuj go: adb pair IP:PORT, potem polacz: adb connect IP:PORT
  echo Sprawdz liste: adb devices -l
  exit /b 1
)

echo Wykryto urzadzen: !DEVICE_COUNT!

rem Zostaw tylko urzadzenia z zainstalowanym Expo Go.
set "READY_COUNT=0"
for /l %%N in (1,1,!DEVICE_COUNT!) do (
  set "DEV=!ADB_DEVICE_%%N!"
  adb -s "!DEV!" shell pm path host.exp.exponent >nul 2>nul
  if errorlevel 1 (
    echo Brak Expo Go na !DEV!. Otwieram Google Play.
    adb -s "!DEV!" shell am start -a android.intent.action.VIEW -d "https://play.google.com/store/apps/details?id=host.exp.exponent"
  ) else (
    set /a READY_COUNT+=1 >nul
    set "READY_DEVICE_!READY_COUNT!=!DEV!"
  )
)

if !READY_COUNT! EQU 0 (
  echo Zadne urzadzenie nie ma Expo Go. Zainstaluj je i uruchom skrypt ponownie.
  exit /b 1
)

set "EXPO_PUBLIC_API_URL=http://%HOST_IP%:8080"
set "EXPO_PUBLIC_USE_MOCKS=false"
set "EXPO_URL=exp://%HOST_IP%:%METRO_PORT%"

curl --silent --fail "http://127.0.0.1:%METRO_PORT%/status" >nul 2>nul
if errorlevel 1 (
  echo Uruchamiam jedna instancje Metro na porcie %METRO_PORT%...
  start "PoGodzinach Expo Metro" /D "%MOBILE%" cmd /k "set EXPO_PUBLIC_API_URL=http://%HOST_IP%:8080&& set EXPO_PUBLIC_USE_MOCKS=false&& npx expo start --go --lan --port %METRO_PORT%"
  call :WAIT_FOR_METRO
  if errorlevel 1 (
    echo Metro nie wystartowalo. Sprawdz okno PoGodzinach Expo Metro.
    exit /b 1
  )
) else (
  echo Metro juz dziala na porcie %METRO_PORT%. Uzywam istniejacej instancji.
)

set "OPENED_COUNT=0"
for /l %%N in (1,1,!READY_COUNT!) do (
  set "DEV=!READY_DEVICE_%%N!"
  echo Otwieram aplikacje na: !DEV!
  adb -s "!DEV!" shell am start -a android.intent.action.VIEW -d "!EXPO_URL!" -p host.exp.exponent
  if errorlevel 1 (
    echo Nie udalo sie otworzyc aplikacji na !DEV!.
  ) else (
    set /a OPENED_COUNT+=1 >nul
  )
)

if !OPENED_COUNT! EQU 0 (
  echo Nie udalo sie otworzyc aplikacji na zadnym urzadzeniu.
  exit /b 1
)

echo.
echo Gotowe. Aplikacja otwarta na !OPENED_COUNT! urzadzeniach.
echo Zaloguj role na odpowiednich telefonach:
echo Pracownik: operator@demo.pl / demo1234
echo Uzytkownik: anna@demo.pl / demo1234
echo API: %EXPO_PUBLIC_API_URL%
exit /b 0

:WAIT_FOR_METRO
for /l %%N in (1,1,45) do (
  curl --silent --fail "http://127.0.0.1:%METRO_PORT%/status" >nul 2>nul
  if not errorlevel 1 exit /b 0
  timeout /t 2 /nobreak >nul
)
exit /b 1
