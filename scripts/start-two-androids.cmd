@echo off
setlocal EnableExtensions EnableDelayedExpansion

rem Start one Expo Go/Metro session on every authorized device from adb devices.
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

rem Nowe zaleznosci po git pull, np. mapa OSM: react-native-webview.
if not exist "%MOBILE%\node_modules\react-native-webview\package.json" (
  echo Instaluje zaleznosci aplikacji mobilnej - npm install...
  pushd "%MOBILE%"
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    popd
    echo Blad: npm install w katalogu mobile nie powiodl sie.
    exit /b 1
  )
  popd
)

rem Wszystkie autoryzowane urzadzenia z "adb devices" - stan dokladnie "device".
set "DEVICES="
set "DEVICE_COUNT=0"
for /f "skip=1 tokens=1,2" %%A in ('adb devices') do (
  if /i "%%B"=="device" (
    set "DEVICES=!DEVICES! %%A"
    set /a DEVICE_COUNT+=1 >nul
  )
)

if !DEVICE_COUNT! EQU 0 (
  echo Blad: brak autoryzowanych urzadzen w adb devices.
  adb devices -l
  echo Sparuj telefon: adb pair IP:PORT, potem polacz: adb connect IP:PORT
  echo Na kazdym telefonie zaakceptuj komunikat debugowania USB/Wi-Fi.
  exit /b 1
)

rem Expo Go jest wymagane; telefon bez Expo Go pomijamy i otwieramy na nim Google Play.
set "READY="
set "READY_COUNT=0"
for %%D in (!DEVICES!) do (
  adb -s %%D shell pm path host.exp.exponent >nul 2>nul
  if errorlevel 1 (
    echo Pomijam %%D: brak Expo Go. Otwieram Google Play.
    adb -s %%D shell am start -a android.intent.action.VIEW -d "https://play.google.com/store/apps/details?id=host.exp.exponent" >nul 2>nul
  ) else (
    echo Expo Go jest zainstalowane na %%D.
    set "READY=!READY! %%D"
    set /a READY_COUNT+=1 >nul
  )
)

if !READY_COUNT! EQU 0 (
  echo Blad: na zadnym telefonie nie ma Expo Go. Zainstaluj je i uruchom skrypt ponownie.
  exit /b 1
)

echo Uruchamiam aplikacje na !READY_COUNT! telefonach:!READY!

rem Nie podpinaj sie do starego Metro: moglo byc uruchomione w trybie dev-client.
netstat -ano | findstr /r /c:":%METRO_PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo Blad: port %METRO_PORT% jest juz zajety.
  echo Zamknij poprzednie Expo w jego oknie klawiszami Ctrl+C, a potem uruchom ten skrypt ponownie.
  echo Ten skrypt startuje Expo Go. Nie naciskaj "a" w terminalu Expo, bo to uruchamia dev build.
  exit /b 1
)

set "EXPO_PUBLIC_API_URL=http://%HOST_IP%:8080"
set "EXPO_PUBLIC_USE_MOCKS=false"
set "EXPO_URL=exp://%HOST_IP%:%METRO_PORT%"

curl --silent --fail "http://%HOST_IP%:8080/health" >nul 2>nul
if errorlevel 1 (
  echo Blad: backend nie odpowiada pod http://%HOST_IP%:8080/health
  echo Uruchom backend i sprawdz Zapore Windows dla portu 8080.
  exit /b 1
)

echo Uruchamiam swiezy serwer Expo Go na porcie %METRO_PORT%...
start "PoGodzinach Expo Go" /D "%MOBILE%" cmd /k "set EXPO_PUBLIC_API_URL=http://%HOST_IP%:8080&& set EXPO_PUBLIC_USE_MOCKS=false&& npx expo start --go --lan --port %METRO_PORT%"
call :WAIT_FOR_METRO
if errorlevel 1 (
  echo Blad: Metro nie wystartowalo. Sprawdz okno PoGodzinach Expo Go i Zapore Windows dla portu %METRO_PORT%.
  exit /b 1
)

echo Otwieram Expo Go z tym samym projektem na wszystkich telefonach...
set "OPENED=0"
for %%D in (!READY!) do (
  adb -s %%D shell am start -W -a android.intent.action.VIEW -d "%EXPO_URL%" -p host.exp.exponent
  if errorlevel 1 (
    echo Nie udalo sie otworzyc Expo Go na %%D.
  ) else (
    set /a OPENED+=1 >nul
  )
)

echo.
echo Expo Go otwarte na !OPENED! z !READY_COUNT! telefonow.
echo Zaloguj sie recznie na odpowiednich ekranach:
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
