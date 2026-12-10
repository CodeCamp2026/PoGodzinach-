import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

// Moduły NFC/HCE ładowane dopiero przy użyciu. W Expo Go (i na iOS) nie ma ich części natywnej —
// wtedy funkcje zwracają null, a przyciski NFC są ukryte zamiast wysypywać aplikację.
type NfcManagerLib = typeof import('react-native-nfc-manager');
type HceLib = typeof import('react-native-hce');

function hasNativeModule(name: string): boolean {
  if (Platform.OS !== 'android') return false;
  try {
    return Boolean(TurboModuleRegistry.get(name) ?? NativeModules[name]);
  } catch {
    return false;
  }
}

export function loadNfcManager(): NfcManagerLib | null {
  if (!hasNativeModule('NfcManager')) return null;
  try {
    return require('react-native-nfc-manager') as NfcManagerLib;
  } catch {
    return null;
  }
}

export function loadHce(): HceLib | null {
  if (!hasNativeModule('Hce')) return null;
  try {
    return require('react-native-hce') as HceLib;
  } catch {
    return null;
  }
}

/** Czy aplikacja ma moduł NFC (dev build na Androidzie). W Expo Go — false. */
export function isNfcModuleAvailable(): boolean {
  return loadNfcManager() !== null;
}
