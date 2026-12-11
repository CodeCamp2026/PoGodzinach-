@echo off
setlocal EnableExtensions EnableDelayedExpansion

rem Start one Expo Go/Metro session on the first two unique, authorized devices.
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

rem Pobierz tylko autoryzowane urzadzenia i odfiltruj zdublowane polaczenia tego samego telefonu.
set "DEVICE_COUNT=0"
for /f "skip=1 tokens=1,2" %%A in ('adb devices') do (
  if /i "%%B"=="device" call :ADD_DEVICE "%%A"
)

if !DEVICE_COUNT! LSS 2 (
  echo Blad: wykryto tylko !DEVICE_COUNT! rozne, autoryzowane urzadzenie(a); wymagane sa dwa.
  echo Sprawdz liste:
  adb devices -l
  echo Sparuj go: adb pair IP:PORT, potem polacz: adb connect IP:PORT
  echo Na kazdym telefonie zaakceptuj komunikat debugowania USB/Wi-Fi.
  exit /b 1
)

echo Uzywam dwoch telefonow:
echo Pracownik: !DEVICE1!
echo Uzytkownik: !DEVICE2!

rem Wymagaj Expo Go na obu telefonach; nie kieruj ich do dev builda.
for %%D in ("!DEVICE1!" "!DEVICE2!") do (
  adb -s %%~D shell pm path host.exp.exponent >nul 2>nul
  if errorlevel 1 (
    echo Blad: brak Expo Go na %%~D. Otwieram Google Play.
    adb -s %%~D shell am start -a android.intent.action.VIEW -d "https://play.google.com/store/apps/details?id=host.exp.exponent"
    echo Zainstaluj Expo Go na obu telefonach i uruchom skrypt ponownie.
    exit /b 1
  ) else (
    echo Expo Go jest zainstalowane na %%~D.
  )
)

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

echo Otwieram Expo Go z tym samym projektem na obu telefonach...
adb -s "!DEVICE1!" shell am start -W -a android.intent.action.VIEW -d "%EXPO_URL%" -p host.exp.exponent
if errorlevel 1 exit /b 1
adb -s "!DEVICE2!" shell am start -W -a android.intent.action.VIEW -d "%EXPO_URL%" -p host.exp.exponent
if errorlevel 1 exit /b 1

echo.
echo Expo Go otwarte na dwoch telefonach.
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

:ADD_DEVICE
set "CANDIDATE=%~1"
set "HARDWARE_ID="
for /f "delims=" %%S in ('adb -s "%CANDIDATE%" shell getprop ro.serialno 2^>nul') do if not defined HARDWARE_ID set "HARDWARE_ID=%%S"
if not defined HARDWARE_ID goto :USE_CANDIDATE_ID
if /i "!HARDWARE_ID!"=="unknown" (
  set "HARDWARE_ID="
  for /f "delims=" %%S in ('adb -s "%CANDIDATE%" shell getprop ro.boot.serialno 2^>nul') do if not defined HARDWARE_ID set "HARDWARE_ID=%%S"
)
if not defined HARDWARE_ID goto :USE_CANDIDATE_ID
if /i "!HARDWARE_ID!"=="unknown" goto :USE_CANDIDATE_ID
goto :CHECK_DUPLICATE_ID

:USE_CANDIDATE_ID
set "HARDWARE_ID=%CANDIDATE%"

:CHECK_DUPLICATE_ID
if not defined HARDWARE_ID set "HARDWARE_ID=%CANDIDATE%"
if /i "!HARDWARE_ID!"=="!HARDWARE1!" exit /b 0
if /i "!HARDWARE_ID!"=="!HARDWARE2!" exit /b 0
set /a DEVICE_COUNT+=1 >nul
if !DEVICE_COUNT! EQU 1 (
  set "DEVICE1=%CANDIDATE%"
  set "HARDWARE1=!HARDWARE_ID!"
)
if !DEVICE_COUNT! EQU 2 (
  set "DEVICE2=%CANDIDATE%"
  set "HARDWARE2=!HARDWARE_ID!"
)
exit /b 0
