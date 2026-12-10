#!/usr/bin/env bash
# Usuwa zależności i cache frontendu (web + mobile).
# Przydatne, gdy node_modules pochodzi z innego systemu (macOS/Windows) i brakuje
# w nim binarek dla bieżącej platformy.
# Użycie: ./clean-frontend.sh [web|mobile ...]   (bez argumentów: web i mobile)
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

log() { printf '\033[1;34m[clean]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[clean]\033[0m %s\n' "$*" >&2; }

TARGETS=("web" "mobile")
if (($# > 0)); then
  TARGETS=("$@")
  for target in "${TARGETS[@]}"; do
    case "$target" in
      web|mobile) ;;
      *) warn "Nieznany cel: $target (dozwolone: web, mobile)"; exit 1 ;;
    esac
  done
fi

for dir in "${TARGETS[@]}"; do
  if [[ ! -d "$dir" ]]; then
    warn "Pomijam $dir — brak katalogu."
    continue
  fi

  for path in "$dir/node_modules" "$dir/dist" "$dir/web-build" "$dir/.expo" "$dir/expo-env.d.ts"; do
    if [[ -e "$path" ]]; then
      rm -rf "$path"
      log "Usunięto $path"
    fi
  done

  while IFS= read -r file; do
    rm -f "$file"
    log "Usunięto $file"
  done < <(find "$dir" -maxdepth 2 -name '*.tsbuildinfo' -not -path '*/node_modules/*' 2>/dev/null)
done

log "Gotowe. Zależności zostaną zainstalowane przy ./start.sh albo przez npm install w web/ i mobile/."
