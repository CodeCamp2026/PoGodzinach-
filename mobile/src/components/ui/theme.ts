// Wspólny motyw aplikacji — wartości z mobile/design/README.md.
// Kolory i rozmiary w ekranach bierzemy tylko stąd.
const palette = {
  bg: '#FFFFFF',
  surface: '#F4F4F4',
  border: '#E2E2E2',
  borderStrong: '#C9C9C9',
  text: '#2E2F31',
  textMuted: '#636466',
  iconInactive: '#8A8A8A',
  green: '#8DC63F',
  greenInk: '#4A7A1A',
  greenSoft: '#EEF6E2',
  red: '#ED1C24',
  redStrong: '#C8161D',
  white: '#FFFFFF',
  // Szara plakietka, sloty zajęte/niedostępne, tło mapy.
  grayBadge: '#E6E6E6',
  grayBadgeText: '#3A3A3A',
  slotUnavailable: '#FAFAFA',
  mapBg: '#F2F2F2',
  mapWater: '#D3D3D3',
  mapRoadCasing: '#D9D9D9',
  // Ciemne tło aparatu u operatora.
  dark: '#1C1D1F',
} as const;

export const colors = {
  ...palette,
  // Stare nazwy — zostają, żeby istniejące ekrany działały do czasu przeróbki.
  primary: palette.green,
  primaryText: palette.text,
  background: palette.bg,
  danger: palette.redStrong,
  dangerBackground: '#FDECEC',
  success: palette.greenInk,
  successBackground: palette.greenSoft,
  available: palette.greenInk,
  unavailable: palette.iconInactive,
} as const;

// Kolory rysunku ikon obiektów (mobile/design/icons/*.svg) — tylko dla FacilityIcon.
export const iconArt = {
  gray: '#9D9FA2',
  orange: '#F7941D',
  orangeLight: '#FFD08A',
  blue: '#4FB3E8',
  pink: '#FF8A8E',
  lime: '#D7E84A',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12, // przyciski, pola
  lg: 16, // karty
  chip: 18,
  tile: 20, // kafelek logo, ramka QR
  round: 999, // kółka
} as const;

export const fontSize = {
  xs: 12,
  sm: 13,
  chip: 14,
  body: 15,
  md: 16,
  subtitle: 17,
  lg: 20,
  title: 22,
  xl: 26,
  hero: 28,
  result: 52,
} as const;

export const layout = {
  headerHeight: 60,
  accentBarHeight: 3,
  accountSize: 40,
  touchSize: 44,
  buttonHeight: 48,
  fieldHeight: 48,
  chipHeight: 36,
  tabIconSize: 28,
  iconTile: 44,
  iconInTile: 30,
  // Pełnoekranowy wynik wejścia (OperatorWynik): kółko z ikoną i szerokość tekstu.
  resultRing: 132,
  resultIcon: 72,
  resultTextWidth: 300,
} as const;
