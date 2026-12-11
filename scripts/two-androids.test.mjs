// node --test scripts/two-androids.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseAdbDevices } from './two-androids.mjs';

const ONEPLUS = 'adb-17653b01-lgYzmG._adb-tls-connect._tcp';
const MOTO = 'adb-ZY22LHSCTZ-iXcamu._adb-tls-connect._tcp';

test('dwa różne telefony po Wi-Fi (wynik z Windows, CRLF) → oba', () => {
  const out = `List of devices attached\r\n${ONEPLUS}\tdevice\r\n${MOTO}\tdevice\r\n\r\n`;
  assert.deepEqual(parseAdbDevices(out).serials, [ONEPLUS, MOTO]);
});

test('tylko stan dokładnie "device"; reszta jako problem', () => {
  const out = `List of devices attached\nA1\tunauthorized\nB2\toffline\nC3\tdevice\n`;
  const r = parseAdbDevices(out);
  assert.deepEqual(r.serials, ['C3']);
  assert.deepEqual(r.bad.map(([s]) => s), ['A1', 'B2']);
});

test('ten sam telefon po USB i po Wi-Fi (mDNS z tym samym serialem) → raz', () => {
  const out = `List of devices attached\n17653b01\tdevice\n${ONEPLUS}\tdevice\n${MOTO}\tdevice\n`;
  assert.deepEqual(parseAdbDevices(out).serials, ['17653b01', MOTO]);
});

test('więcej niż dwa i linie demona adb → kolejność z adb, bez duplikatów', () => {
  const out = `* daemon not running; starting now at tcp:5037\n* daemon started successfully\nList of devices attached\nX\tdevice\nY\tdevice\nX\tdevice\nZ\tdevice\n`;
  assert.deepEqual(parseAdbDevices(out).serials, ['X', 'Y', 'Z']);
});

test('adb devices -l (dodatkowe kolumny) też działa', () => {
  const out = `List of devices attached\n${ONEPLUS} device product:OnePlus model:CPH2197 transport_id:1\n${MOTO} device product:moto model:motorola_edge_60_pro transport_id:2\n`;
  assert.deepEqual(parseAdbDevices(out).serials, [ONEPLUS, MOTO]);
});
