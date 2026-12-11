#!/usr/bin/env bash
# Uruchamia całe środowisko developerskie: PostgreSQL, Swagger UI, backend oraz web/mobile (jeśli są zainicjalizowane).
# Użycie: ./start.sh [--docker|--gradle] [--expo-go]
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

DB_SERVICE="postgres"
DB_USER="${POSTGRES_USER:-pogodzinach}"
DB_NAME="${POSTGRES_DB:-pogodzinach}"
BACKEND_URL="http://localhost:8080"
BACKEND_MODE="gradle"
MOBILE_SCRIPT="start"
# Skrypt jest wyłącznie developerski: lokalnie wgrywamy też konta demo (hasło demo1234).
# Compose bez tej zmiennej ich nie tworzy. Wyłączenie: SEED_DEMO_ACCOUNTS=false ./start.sh
export SEED_DEMO_ACCOUNTS="${SEED_DEMO_ACCOUNTS:-true}"
CHILD_PIDS=()

log() { printf '\033[1;34m[start]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[start]\033[0m %s\n' "$*" >&2; }
fail() { printf '\033[1;31m[start]\033[0m %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Uruchamia całe środowisko developerskie.

Opcje:
  --gradle   backend przez Gradle (domyślnie, wymaga Javy 21+)
  --docker   backend w kontenerze (docker compose)
  --expo-go  mobile w Expo Go (npm run go); domyślnie dev build (npm start)
  -h, --help pokazuje tę pomoc

Bez opcji: jeśli Java jest dostępna, backend startuje przez Gradle,
w przeciwnym razie automatycznie w Dockerze.

Zatrzymanie: Ctrl+C. PostgreSQL i Swagger UI zostają uruchomione w tle;
zatrzymasz je przez: docker compose down
EOF
}

for arg in "$@"; do
  case "$arg" in
    --docker) BACKEND_MODE="docker" ;;
    --gradle) BACKEND_MODE="gradle" ;;
    --expo-go) MOBILE_SCRIPT="go" ;;
    -h|--help) usage; exit 0 ;;
    *) warn "Nieznana opcja: $arg"; usage; exit 1 ;;
  esac
done

cleanup() {
  trap - EXIT INT TERM
  if ((${#CHILD_PIDS[@]} > 0)); then
    log "Zatrzymuję procesy uruchomione przez skrypt..."
    for pid in "${CHILD_PIDS[@]}"; do
      kill "$pid" 2>/dev/null || true
    done
    wait 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# --- Wymagania ---
command -v docker >/dev/null 2>&1 || fail "Nie znaleziono Dockera. Zainstaluj Docker i uruchom go."
docker compose version >/dev/null 2>&1 || fail "Nie znaleziono 'docker compose' (plugin Compose)."
docker info >/dev/null 2>&1 || fail "Docker nie jest uruchomiony. Uruchom Docker Desktop / daemon i spróbuj ponownie."

if [[ "$BACKEND_MODE" == "gradle" ]] && ! command -v java >/dev/null 2>&1; then
  warn "Nie znaleziono Javy — backend zostanie uruchomiony w Dockerze."
  BACKEND_MODE="docker"
fi

# --- PostgreSQL ---
log "Uruchamiam PostgreSQL (docker compose)..."
docker compose up -d "$DB_SERVICE"

log "Czekam na gotowość PostgreSQL..."
db_ready=0
for _ in $(seq 1 60); do
  if docker compose exec -T "$DB_SERVICE" pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; then
    db_ready=1
    break
  fi
  sleep 1
done
if [[ "$db_ready" -ne 1 ]]; then
  fail "PostgreSQL nie wystartował w 60 s. Sprawdź: docker compose logs $DB_SERVICE"
fi

if [[ "$BACKEND_MODE" == "gradle" ]]; then
  log "Wykonuję migracje i idempotentny seed Lublina przed backendem (konta demo: $SEED_DEMO_ACCOUNTS)..."
  docker compose run --rm seed-lublin
fi

# --- Swagger UI ---
log "Uruchamiam Swagger UI (docker compose)..."
if ! docker compose up -d swagger-ui; then
  warn "Swagger UI nie wystartował (kontynuuję bez niego)."
  warn "Jeśli widzisz błąd bind-mount na Docker Desktop/WSL, spróbuj:"
  warn "  docker rm -f pogodzinach--swagger-ui-1 2>/dev/null || true"
  warn "  docker compose up -d swagger-ui"
  warn "a jeśli to nie pomoże: zrestartuj Docker Desktop."
fi

# --- Web / mobile (uruchamiane, gdy projekt Node istnieje) ---
start_node_app() {
  local dir="$1"
  local name="$2"
  local script="${3:-start}"

  if [[ ! -f "$dir/package.json" ]]; then
    log "Pomijam $name — brak $dir/package.json (projekt jeszcze nie zainicjalizowany)."
    return
  fi
  if ! command -v npm >/dev/null 2>&1; then
    warn "Pomijam $name — nie znaleziono npm."
    return
  fi
  if grep -Eq '"dev"[[:space:]]*:' "$dir/package.json"; then
    script="dev"
  fi
  # npm install uruchamiamy zawsze: gdy node_modules pochodzi z innego systemu
  # (np. macOS/Windows), brakuje w nim binarek dla bieżącej platformy.
  log "Synchronizuję zależności $name (npm install)..."
  (cd "$dir" && npm install --no-audit --no-fund)

  log "Uruchamiam $name (npm run $script)..."
  (cd "$dir" && exec npm run "$script") &
  CHILD_PIDS+=("$!")
}

start_node_app "web" "panel web"
start_node_app "mobile" "aplikacja mobilna" "$MOBILE_SCRIPT"

# --- Backend ---
log "Backend: $BACKEND_URL (tryb: $BACKEND_MODE)"
log "Health check: $BACKEND_URL/health"
log "Swagger UI: http://localhost:8083"
log "PostgreSQL: localhost:5433 (baza: $DB_NAME, użytkownik: $DB_USER)"

if [[ "$BACKEND_MODE" == "docker" ]]; then
  # Zatrzymaj ewentualny stary kontener backendu, żeby nie kolidował z portem 8080.
  docker compose stop backend >/dev/null 2>&1 || true
  log "Buduję i uruchamiam backend w Dockerze..."
  docker compose up -d --build backend
  log "Backend działa w kontenerze. Ctrl+C kończy podgląd logów."
  log "Zatrzymanie kontenerów: docker compose down"
  docker compose logs -f backend
else
  # Kontener backendu z poprzedniego uruchomienia blokowałby port 8080.
  docker compose stop backend >/dev/null 2>&1 || true
  (cd backend && exec ./gradlew run --console=plain)
fi
