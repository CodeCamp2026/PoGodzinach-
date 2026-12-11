# Jak uruchomić demo?

> [!WARNING]
> Aby prawidłowo uruchomić demo, należy posiadać urządzenie z systemem operacynym Android, który wspiera działanie aplikacji Expo Go oraz mają odblokowane działanie deamona `adbd`

## Połączenie z telefonem

Aby podłączyć telefon z komputerem używamy opcji debugowania bezprzewodowego. Łączymy się poprzez zeskanowanie QR koda w adb:
```cmd
adb pair --qr
```

oraz skanujesz kod QR za pomocą telefonu

## Odpalenie backendu oraz strony urzędowej

> [!IMPORTANT]
> Do odpalenia backendu wymagane będzie posiadanie działjącego `dockera` oraz odpalonego `dockerd`

Następnie po podłączeniu telefonu. Odpalamy backend za pomocą komendy uruchamianej w systemie `wsl` na systemie `Ubuntu-26-04`:
```bash
./start.sh
```

## Odpalanie aplikacji mobilnej

> [!IMPORTANT]
> Do odpalenia aplikacji mobilnej będzie wymagany `Node.js 20` lub nowszej

Do odpalenia aplikacji mobilnej trzeba na systemie `Windows` w wersji nowszej niż `Windows NT 7`:
```cmd
scripts\start-two-androids.cmd
```

## Informacje ogólne

Skrypt uruchamia bazę, wykonuje migracje, wgrywa katalog obiektów i konta demo, a potem startuje backend, panel i aplikację mobilną.

| Usługa | Adres |
|---|---|
| Panel web | http://localhost:5173 |
| API | http://localhost:8080 (`/health` sprawdza działanie) |
| Swagger UI (przeglądarka API) | http://localhost:8083 |
| PostgreSQL | `localhost:5433` |

Telefon musi znać adres komputera: skopiuj `mobile/.env.example` do `mobile/.env`, ustaw `EXPO_PUBLIC_API_URL` i połącz oba urządzenia z tą samą siecią. Dev build, NFC i dwa telefony naraz opisuje [mobile/README.md](mobile/README.md).
