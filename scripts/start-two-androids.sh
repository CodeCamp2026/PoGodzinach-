#!/usr/bin/env bash
# Dwa telefony Android: dev build z mapą (domyślnie) albo Expo Go bez mapy (--go).
# Użycie: scripts/start-two-androids.sh [--go] [--rebuild] [--one] [--port 8082]
exec node "$(dirname "$0")/two-androids.mjs" "$@"
