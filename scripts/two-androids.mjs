#!/usr/bin/env node
// Uruchamia aplikację mobilną na (domyślnie) dwóch telefonach Android podłączonych przez ADB.
//
// Domyślnie: development build z MapLibre (mapa działa). Skrypt:
//   1. znajduje adb i dwa różne, autoryzowane telefony,
//   2. sprawdza backend na laptopie (http://127.0.0.1:8080/health),
//   3. buduje APK dev builda, jeśli go brak (lub --rebuild / inne ABI telefonu),
//   4. instaluje ten sam APK na obu telefonach,
//   5. ustawia `adb reverse` dla Metro i backendu — telefony używają localhost,
//      więc nie trzeba podawać IP laptopa (działa po USB i po ADB Wi-Fi),
//   6. startuje świeże Metro (--clear, bo EXPO_PUBLIC_* są wklejane do bundla),
//   7. otwiera ten sam projekt na obu telefonach.
//
// --go      Expo Go zamiast dev builda (bez mapy, bez NFC) — tylko awaryjnie.
// --rebuild wymuś ponowne zbudowanie APK.
// --one     wystarczy jeden telefon.
// --port N  port Metro (domyślnie 8082).
// --backend-port N  port backendu na laptopie (domyślnie 8080).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MOBILE = path.join(ROOT, 'mobile');
const ANDROID = path.join(MOBILE, 'android');
const APK = path.join(ANDROID, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const APK_ABIS = `${APK}.abis`;
const IS_WIN = process.platform === 'win32';
const EXPO_GO = 'host.exp.exponent';

const appJson = JSON.parse(fs.readFileSync(path.join(MOBILE, 'app.json'), 'utf8')).expo;
const PACKAGE = appJson.android.package;
const DEV_SCHEME = `exp+${appJson.slug}`;

// ---------- argumenty ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const MODE_GO = flag('--go');
const REBUILD = flag('--rebuild');
const MIN_DEVICES = flag('--one') ? 1 : 2;
const METRO_PORT = Number(option('--port', '8082'));
const BACKEND_PORT = Number(option('--backend-port', '8080'));
const API_URL = `http://localhost:${BACKEND_PORT}`;
for (const a of args) {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(a)) {
    console.log(`Uwaga: IP laptopa (${a}) nie jest już potrzebne — telefony łączą się przez adb reverse.`);
  }
}

const log = (msg) => console.log(`[two-androids] ${msg}`);
function fail(msg, hints = []) {
  console.error(`\n[two-androids] BŁĄD: ${msg}`);
  for (const h of hints) console.error(`  - ${h}`);
  process.exit(1);
}

// ---------- narzędzia ----------
function sdkCandidates() {
  const list = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT];
  if (IS_WIN && process.env.LOCALAPPDATA) list.push(path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'));
  list.push(path.join(os.homedir(), 'Library', 'Android', 'sdk'), path.join(os.homedir(), 'Android', 'Sdk'));
  return list.filter((p) => p && fs.existsSync(p));
}

function findAdb() {
  const exe = IS_WIN ? 'adb.exe' : 'adb';
  const which = spawnSync(IS_WIN ? 'where' : 'which', ['adb'], { encoding: 'utf8' });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim().split(/\r?\n/)[0];
  const dirs = sdkCandidates().map((s) => path.join(s, 'platform-tools'));
  dirs.push(path.join(os.homedir(), 'Downloads', 'platform-tools'));
  for (const d of dirs) if (fs.existsSync(path.join(d, exe))) return path.join(d, exe);
  return null;
}

function findJavaHome() {
  if (process.env.JAVA_HOME && fs.existsSync(process.env.JAVA_HOME)) return process.env.JAVA_HOME;
  const candidates = IS_WIN
    ? ['C:\\Program Files\\Android\\Android Studio\\jbr']
    : [
        '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
        '/opt/homebrew/opt/openjdk@21',
        '/opt/homebrew/opt/openjdk@17',
        '/usr/local/opt/openjdk@21',
        '/usr/local/opt/openjdk@17',
      ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  if (process.platform === 'darwin') {
    const r = spawnSync('/usr/libexec/java_home', ['-v', '17+'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null; // gradlew spróbuje `java` z PATH
}

let ADB = null; // ustawiane w main() — import modułu (testy) nie wymaga adb

function adb(serial, ...rest) {
  const a = serial ? ['-s', serial, ...rest] : rest;
  return spawnSync(ADB, a, { encoding: 'utf8' });
}
const shell = (serial, cmd) => (adb(serial, 'shell', cmd).stdout || '').trim();

// ---------- urządzenia ----------
// Wiersze `adb devices` ze stanem dokładnie `device`, unikalne po serialu ADB.
// Bez deduplikacji po getprop (różne telefony potrafią zwracać ten sam/pusty ro.serialno).
// Jedyny wyjątek: wpis Wi-Fi z mDNS `adb-<serialUSB>-xxxx._adb-tls-connect._tcp` dla telefonu,
// który już jest na liście po USB pod `<serialUSB>` — to ten sam telefon.
export function parseAdbDevices(out) {
  const rows = out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('List of devices') && !l.startsWith('*'))
    .map((l) => l.split(/\s+/))
    .filter((r) => r.length >= 2);
  const bad = rows.filter(([, state]) => state !== 'device');
  const serials = [];
  for (const [serial, state] of rows) {
    if (state === 'device' && !serials.includes(serial)) serials.push(serial);
  }
  const usbSerialOf = (s) => s.match(/^adb-([^-]+)-[^.]+\._adb-tls-connect\._tcp\.?$/)?.[1] ?? null;
  const unique = serials.filter((s) => {
    const usb = usbSerialOf(s);
    return !(usb && serials.includes(usb));
  });
  return { serials: unique, bad };
}

function listDevices() {
  const { serials, bad } = parseAdbDevices(adb(null, 'devices').stdout || '');
  const devices = [];
  for (const serial of serials) {
    // Osiągalność: telefon na liście, ale bez odpowiedzi powłoki (np. zerwane Wi-Fi) pomijamy.
    if (shell(serial, 'echo ok') !== 'ok') {
      log(`Pomijam ${serial}: nie odpowiada (adb shell).`);
      continue;
    }
    devices.push({
      serial,
      model: shell(serial, 'getprop ro.product.model') || serial,
      abi: shell(serial, 'getprop ro.product.cpu.abi') || 'arm64-v8a',
    });
  }
  return { devices, bad };
}

// ---------- backend / port ----------
async function backendHealthy() {
  try {
    const r = await fetch(`http://127.0.0.1:${BACKEND_PORT}/health`, { signal: AbortSignal.timeout(3000) });
    return r.ok;
  } catch {
    return false;
  }
}

// Stare Metro słucha zwykle na 127.0.0.1 — samo listen na 0.0.0.0 tego nie wykryje (macOS/Windows),
// więc najpierw próba połączenia z localhost (IPv4 i IPv6), potem listen.
function somethingListens(port, host) {
  return new Promise((resolve) => {
    const sock = net.connect({ port, host });
    sock.setTimeout(1000);
    sock.once('connect', () => { sock.destroy(); resolve(true); });
    sock.once('timeout', () => { sock.destroy(); resolve(false); });
    sock.once('error', () => resolve(false));
  });
}

async function portFree(port) {
  if ((await somethingListens(port, '127.0.0.1')) || (await somethingListens(port, '::1'))) return false;
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port);
  });
}

async function waitForMetro(child) {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) return false;
    try {
      const r = await fetch(`http://127.0.0.1:${METRO_PORT}/status`, { signal: AbortSignal.timeout(2000) });
      if ((await r.text()).includes('packager-status:running')) return true;
    } catch {
      /* jeszcze nie działa */
    }
    await new Promise((res) => setTimeout(res, 1000));
  }
  return false;
}

// ---------- dev build ----------
function run(cmd, cmdArgs, opts) {
  log(`$ ${cmd} ${cmdArgs.join(' ')}`);
  const r = spawnSync(cmd, cmdArgs, { stdio: 'inherit', shell: IS_WIN, ...opts });
  return r.status === 0;
}

function ensureApk(abis) {
  const builtAbis = fs.existsSync(APK_ABIS) ? fs.readFileSync(APK_ABIS, 'utf8').trim().split(',') : [];
  const missingAbi = abis.some((a) => !builtAbis.includes(a));
  if (fs.existsSync(APK) && !REBUILD && !missingAbi) {
    log(`Używam istniejącego APK (${builtAbis.join(', ')}): ${APK}`);
    return;
  }
  if (!fs.existsSync(path.join(ANDROID, 'gradlew'))) {
    log('Brak katalogu mobile/android — generuję projekt natywny (expo prebuild)...');
    if (!run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install'], { cwd: MOBILE })) {
      fail('expo prebuild nie powiódł się.', ['Uruchom w mobile/: npm install, potem ponownie ten skrypt.']);
    }
  }
  const sdk = sdkCandidates()[0];
  if (!sdk) {
    fail('Brak Android SDK do zbudowania dev builda.', [
      'Zainstaluj Android Studio (SDK Manager: Android SDK Platform 37, Build-Tools 37, NDK 27.1, CMake 3.22).',
      'Albo ustaw ANDROID_HOME. Awaryjnie bez mapy: dodaj --go (Expo Go).',
    ]);
  }
  const localProps = path.join(ANDROID, 'local.properties');
  if (!fs.existsSync(localProps)) fs.writeFileSync(localProps, `sdk.dir=${sdk.replace(/\\/g, '\\\\')}\n`);
  const env = { ...process.env, ANDROID_HOME: sdk };
  const javaHome = findJavaHome();
  if (javaHome) env.JAVA_HOME = javaHome;
  log(`Buduję dev build dla ABI: ${abis.join(', ')} (pierwszy raz 10–20 min)...`);
  const gradlew = IS_WIN ? 'gradlew.bat' : './gradlew';
  const ok = run(gradlew, ['assembleDebug', `-PreactNativeArchitectures=${abis.join(',')}`], { cwd: ANDROID, env });
  if (!ok || !fs.existsSync(APK)) {
    fail('Budowanie APK nie powiodło się (log powyżej).', [
      'Najczęściej: brak JDK 17+ (ustaw JAVA_HOME, np. na jbr z Android Studio) albo brak pakietów SDK.',
    ]);
  }
  fs.writeFileSync(APK_ABIS, abis.join(','));
}

function installApk(dev) {
  log(`Instaluję dev build na ${dev.model} (${dev.serial})...`);
  let r = adb(dev.serial, 'install', '-r', '-d', APK);
  let out = `${r.stdout}${r.stderr}`;
  if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/i.test(out)) {
    log('Na telefonie jest wersja z innym podpisem — odinstalowuję ją i instaluję dev build.');
    adb(dev.serial, 'uninstall', PACKAGE);
    r = adb(dev.serial, 'install', '-r', APK);
    out = `${r.stdout}${r.stderr}`;
  }
  if (!/Success/.test(out)) fail(`Instalacja na ${dev.serial} nie powiodła się:\n${out.trim()}`);
}

// ---------- główny przebieg ----------
async function main() {
  ADB = findAdb();
  if (!ADB) {
    fail('Nie znaleziono adb.', [
      'Zainstaluj Android Studio (zawiera SDK i adb) albo platform-tools.',
      'Albo ustaw ANDROID_HOME na katalog Android SDK.',
    ]);
  }
  log(`adb: ${ADB}`);
  log(`Tryb: ${MODE_GO ? 'Expo Go (BEZ mapy)' : 'development build (z mapą MapLibre)'}`);

  const { devices, bad } = listDevices();
  if (devices.length < MIN_DEVICES) {
    fail(`Wykryto ${devices.length} autoryzowany(ch) telefon(ów), potrzeba ${MIN_DEVICES}.`, [
      ...bad.map(([s, st]) => `${s}: ${st} (unauthorized = zaakceptuj debugowanie na telefonie)`),
      'USB: włącz Opcje programisty → Debugowanie USB, podłącz kablem, zaakceptuj komunikat.',
      'Wi-Fi: Debugowanie bezprzewodowe → adb pair IP:PORT, potem adb connect IP:PORT.',
      'Sprawdź: adb devices -l',
    ]);
  }
  const targets = devices.slice(0, MIN_DEVICES === 1 ? 1 : 2);
  if (devices.length > targets.length) {
    log(`Gotowych telefonów: ${devices.length} — używam pierwszych ${targets.length} z listy adb:`);
    devices.forEach((d) => log(`  ${targets.includes(d) ? '✓' : ' '} ${d.serial} (${d.model})`));
  }
  targets.forEach((d, i) => log(`Telefon ${i + 1}: ${d.model} (${d.serial}, ${d.abi})`));

  if (!(await backendHealthy())) {
    fail(`Backend nie odpowiada pod http://127.0.0.1:${BACKEND_PORT}/health.`, [
      'Uruchom najpierw: ./start.sh (macOS/Linux) albo docker compose up -d (seed Lublina + backend).',
    ]);
  }
  log(`Backend OK: http://127.0.0.1:${BACKEND_PORT}`);

  if (!(await portFree(METRO_PORT))) {
    fail(`Port Metro ${METRO_PORT} jest zajęty — prawdopodobnie stare Expo/Metro (np. w innym trybie).`, [
      'Zamknij je w jego oknie klawiszami Ctrl+C i uruchom skrypt ponownie,',
      `albo wybierz inny port: --port ${METRO_PORT + 1}`,
    ]);
  }

  if (MODE_GO) {
    for (const d of targets) {
      if (!shell(d.serial, `pm path ${EXPO_GO}`)) {
        adb(d.serial, 'shell', `am start -a android.intent.action.VIEW -d 'market://details?id=${EXPO_GO}'`);
        fail(`Brak Expo Go na ${d.model}. Otworzyłem sklep — zainstaluj i uruchom ponownie.`);
      }
    }
    log(`Expo Go zainstalowane na ${targets.length} telefonach.`);
  } else {
    ensureApk([...new Set(targets.map((d) => d.abi))]);
    for (const d of targets) installApk(d);
    for (const d of targets) {
      if (!shell(d.serial, `pm path ${PACKAGE}`)) fail(`Po instalacji brak ${PACKAGE} na ${d.serial}.`);
    }
    log(`Dev build (${PACKAGE}) zainstalowany na ${targets.length} telefonach.`);
  }

  // Telefon → localhost:<port> trafia na laptop. Bez IP, bez zapory Windows dla Wi-Fi.
  for (const d of targets) {
    for (const port of [METRO_PORT, BACKEND_PORT]) {
      const r = adb(d.serial, 'reverse', `tcp:${port}`, `tcp:${port}`);
      if (r.status !== 0) fail(`adb reverse tcp:${port} na ${d.serial} nie powiódł się: ${r.stderr}`);
    }
  }
  log(`adb reverse ustawione (Metro ${METRO_PORT}, backend ${BACKEND_PORT}). API w aplikacji: ${API_URL}`);

  const env = {
    ...process.env,
    // Nadpisuje mobile/.env (stare IP). @expo/env nie nadpisuje zmiennych już ustawionych.
    EXPO_PUBLIC_API_URL: API_URL,
    EXPO_PUBLIC_USE_MOCKS: 'false',
  };
  const expoArgs = ['expo', 'start', MODE_GO ? '--go' : '--dev-client', '--localhost', '--port', String(METRO_PORT), '--clear'];
  log(`Startuję świeże Metro: npx ${expoArgs.join(' ')}`);
  const metro = spawn('npx', expoArgs, { cwd: MOBILE, env, stdio: 'inherit', shell: IS_WIN });
  process.on('SIGINT', () => metro.kill('SIGINT'));
  metro.on('exit', (code) => process.exit(code ?? 0));

  if (!(await waitForMetro(metro))) fail('Metro nie wystartowało w 120 s (log powyżej).');

  const metroUrl = `http://localhost:${METRO_PORT}`;
  for (const d of targets) {
    adb(d.serial, 'shell', `am force-stop ${MODE_GO ? EXPO_GO : PACKAGE}`);
    const cmd = MODE_GO
      ? `am start -a android.intent.action.VIEW -d 'exp://localhost:${METRO_PORT}' ${EXPO_GO}`
      : `am start -a android.intent.action.VIEW -d '${DEV_SCHEME}://expo-development-client/?url=${encodeURIComponent(metroUrl)}' ${PACKAGE}`;
    const r = adb(d.serial, 'shell', cmd);
    if (r.status !== 0 || /Error/.test(r.stdout)) fail(`Nie udało się otworzyć aplikacji na ${d.serial}: ${r.stdout}${r.stderr}`);
  }
  await new Promise((res) => setTimeout(res, 5000));
  for (const d of targets) {
    const pid = shell(d.serial, `pidof ${MODE_GO ? EXPO_GO : PACKAGE}`);
    log(`${d.model}: ${pid ? 'aplikacja działa' : 'aplikacja NIE działa — sprawdź telefon / adb logcat'}`);
  }
  log('Pierwsze otwarcie buduje bundle JS (do ~1 min). Zaloguj się na każdym telefonie:');
  log('  pracownik wejścia: operator@demo.pl, użytkownik: anna@demo.pl (hasło demo1234, konta demo z ./start.sh)');
  log('Ctrl+C kończy Metro.');
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) main().catch((e) => fail(e?.stack || String(e)));
