import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { colors, layout, radius } from './theme';

export type FacilityIconKind = 'pitch' | 'pool' | 'gym' | 'court' | 'hall' | 'multi';

/** Typ z API → ikona. Nieznane typy (np. OTHER) → multi. */
export function facilityIconKind(type: string | null | undefined): FacilityIconKind {
  switch (type) {
    case 'PITCH':
      return 'pitch';
    case 'POOL':
      return 'pool';
    case 'GYM':
      return 'gym';
    case 'COURT':
      return 'court';
    case 'HALL':
      return 'hall';
    default:
      return 'multi';
  }
}

type Props = {
  /** Typ obiektu z API (PITCH, POOL, GYM, COURT, HALL, inne → multi). */
  type: string | null | undefined;
  /** Rozmiar ikony w px; domyślnie 30 (w kafelku), 20 w chipach. */
  size?: number;
  /** Kafelek 44×44 greenSoft z ikoną w środku (listy, karty). */
  tile?: boolean;
};

// Kolory rysunku ikon (mobile/design/icons/*.svg) — część grafiki, nie motywu.
const ink = colors.text;
const art = {
  gray: '#9D9FA2',
  orange: '#F7941D',
  orangeLight: '#FFD08A',
  blue: '#4FB3E8',
  pink: '#FF8A8E',
  lime: '#D7E84A',
};

export function FacilityIcon({ type, size = layout.iconInTile, tile = false }: Props) {
  const icon = (
    <Svg width={size} height={size} viewBox="0 0 48 48" stroke={ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[facilityIconKind(type)]}
    </Svg>
  );
  if (!tile) return icon;
  return (
    <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {icon}
    </View>
  );
}

const ICONS: Record<FacilityIconKind, React.JSX.Element> = {
  pitch: (
    <G>
      <Ellipse cx="24" cy="42" rx="17" ry="4" fill={colors.green} />
      <Circle cx="24" cy="22" r="17" fill={colors.white} />
      <Path d="M24 14.5l7 5.1-2.7 8.2h-8.6l-2.7-8.2z" fill={ink} />
      <Path d="M24 5v9.5M31 19.6l9-2.6M28.3 27.8l5.4 7.4M19.7 27.8l-5.4 7.4M17 19.6l-9-2.6" fill="none" />
    </G>
  ),
  hall: (
    <G>
      <Ellipse cx="24" cy="43" rx="14" ry="3" fill={colors.border} stroke="none" />
      <Circle cx="24" cy="22" r="17" fill={art.orange} />
      <Path d="M7 22h34M24 5v34M11.5 10c5 4.5 5 19.5 0 24M36.5 10c-5 4.5-5 19.5 0 24" fill="none" />
      <Path d="M15 11.5a11 11 0 0 1 5-3" fill="none" stroke={art.orangeLight} strokeWidth={3} />
    </G>
  ),
  pool: (
    <G>
      <Path d="M4 26c3.3-3 6.7-3 10 0s6.7 3 10 0 6.7-3 10 0 6.7 3 10 0V42a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill={art.blue} />
      <Path d="M8 36c2.7-2 5.3-2 8 0s5.3 2 8 0 5.3-2 8 0 5.3 2 8 0" fill="none" stroke={colors.white} strokeWidth={2.5} />
      <Circle cx="18" cy="17" r="6" fill={colors.red} />
      <Path d="M14 15.5h8" fill="none" stroke={colors.white} strokeWidth={2} />
      <Path d="M25 22c3-8 11-10 16-5" fill="none" strokeWidth={3.5} />
    </G>
  ),
  gym: (
    <G>
      <Rect x="13" y="21.5" width="22" height="5" rx="2" fill={art.gray} />
      <Rect x="7" y="13" width="7" height="22" rx="3" fill={colors.red} />
      <Rect x="34" y="13" width="7" height="22" rx="3" fill={colors.red} />
      <Rect x="2.5" y="17" width="5" height="14" rx="2" fill={colors.textMuted} />
      <Rect x="40.5" y="17" width="5" height="14" rx="2" fill={colors.textMuted} />
      <Path d="M9 16v6M36 16v6" fill="none" stroke={art.pink} strokeWidth={2} />
    </G>
  ),
  court: (
    <G>
      <Path d="M27 27l13 13" fill="none" stroke={ink} strokeWidth={10} />
      <Path d="M27 27l13 13" fill="none" stroke={colors.red} strokeWidth={5} />
      <Ellipse cx="18" cy="18" rx="12" ry="13" transform="rotate(-45 18 18)" fill={colors.white} />
      <Path d="M11 13l14 14M8 19l10 10M14 8l12 12M13 25l12-12M9 21l12-12M17 28l9-9" fill="none" stroke={art.gray} strokeWidth={1.5} />
      <Ellipse cx="18" cy="18" rx="12" ry="13" transform="rotate(-45 18 18)" fill="none" />
      <Circle cx="38" cy="11" r="7" fill={art.lime} />
      <Path d="M33 7.5c3 1 3 6 0 7M43 7.5c-3 1-3 6 0 7" fill="none" stroke={colors.white} strokeWidth={2} />
    </G>
  ),
  multi: (
    <G>
      <Rect x="7" y="4" width="34" height="20" rx="3" fill={colors.white} />
      <Rect x="17" y="10" width="14" height="10" rx="1.5" fill="none" stroke={colors.red} strokeWidth={2.5} />
      <Path d="M14 26l3.5 16M34 26l-3.5 16M15.5 32h17M16.8 37.5h14.4M20 26l1.5 16M28 26l-1.5 16" fill="none" strokeWidth={2} />
      <Ellipse cx="24" cy="25" rx="11" ry="3" fill={art.orange} />
    </G>
  ),
};

const styles = StyleSheet.create({
  tile: {
    width: layout.iconTile,
    height: layout.iconTile,
    borderRadius: radius.md,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
