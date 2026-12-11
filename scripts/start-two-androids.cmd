@echo off
setlocal EnableExtensions

rem Start one Expo Go/Metro session and open it on two Android devices.
rem Usage: scripts\start-two-androids.cmd <laptop-ip> [device-1] [device-2]

set "ROOT=%~dp0.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"
set "MOBILE=%ROOT%\mobile"
set "METRO_PORT=8082"
set "DEVICE1=%~2"
set "DEVICE2=%~3"
set "HOST_IP=%~1"

if not defined DEVICE1 set "DEVICE1=adb-RZCY60SNJFF-355nzT._adb-tls-connect._tcp"
if not defined DEVICE2 set "DEVICE2=adb-ZY22LHSCTZ-iXcamu._adb-tls-connect._tcp"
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

for %%D in ("%DEVICE1%" "%DEVICE2%") do (
  adb -s %%~D get-state 2>nul | findstr /x "device" >nul
  if errorlevel 1 (
    echo Telefon %%~D nie jest polaczony.
    echo Sparuj go: adb pair IP:PORT, potem polacz: adb connect IP:PORT
    echo Sprawdz identyfikatory: adb devices -l
    exit /b 1
  )
)

for %%D in ("%DEVICE1%" "%DEVICE2%") do (
  adb -s %%~D shell pm path host.exp.exponent >nul 2>nul
  if errorlevel 1 (
    echo Brak Expo Go na %%~D. Otwieram Google Play.
    adb -s %%~D shell am start -a android.intent.action.VIEW -d "https://play.google.com/store/apps/details?id=host.exp.exponent"
    echo Zainstaluj Expo Go na obu telefonach i uruchom skrypt ponownie.
    exit /b 1
  )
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

echo Otwieram aplikacje na telefonie pracownika: %DEVICE1%
adb -s "%DEVICE1%" shell am start -a android.intent.action.VIEW -d "%EXPO_URL%" -p host.exp.exponent
if errorlevel 1 exit /b 1

echo Otwieram aplikacje na telefonie uzytkownika: %DEVICE2%
adb -s "%DEVICE2%" shell am start -a android.intent.action.VIEW -d "%EXPO_URL%" -p host.exp.exponent
if errorlevel 1 exit /b 1

echo.
echo Gotowe. Zaloguj role na odpowiednich telefonach:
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
