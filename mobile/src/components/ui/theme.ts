// Wspólny motyw aplikacji — kolory, odstępy, typografia.
export const colors = {
  primary: '#1565C0',
  primaryText: '#FFFFFF',
  background: '#F5F7FA',
  surface: '#FFFFFF',
  text: '#1A1A1A',
  textMuted: '#5F6B7A',
  border: '#D0D7E2',
  danger: '#C62828',
  dangerBackground: '#FDECEA',
  success: '#2E7D32',
  successBackground: '#E8F5E9',
  available: '#2E7D32',
  unavailable: '#9E9E9E',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
} as const;

export const fontSize = {
  sm: 13,
  md: 16,
  lg: 20,
  xl: 26,
} as const;
