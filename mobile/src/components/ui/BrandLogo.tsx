import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radius } from './theme';

type Props = {
  /** Bok kafelka w px; domyślnie 72 (ekran logowania). */
  size?: number;
};

/** Logo: zielony kafelek z dzwonkiem i czerwoną kropką w rogu. */
export function BrandLogo({ size = 72 }: Props) {
  const scale = size / 72;
  const dot = 18 * scale;
  return (
    <View
      style={[styles.tile, { width: size, height: size, borderRadius: radius.tile * scale }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={38 * scale} height={38 * scale} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M6 17V11a6 6 0 0 1 12 0v6" />
        <Path d="M4 17h16" />
        <Path d="M10.5 20a1.5 1.5 0 0 0 3 0" />
        <Path d="M12 3v2" />
      </Svg>
      <View style={[styles.dot, { width: dot, height: dot, top: -4 * scale, right: -4 * scale, borderWidth: 3 * scale }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', borderRadius: radius.round, backgroundColor: colors.red, borderColor: colors.white },
});
