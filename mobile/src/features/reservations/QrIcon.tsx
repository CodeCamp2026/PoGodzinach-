import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '@/components/ui';

/** Ikona kodu QR do przycisku „Pokaż kod wejścia” (wg mobile/design/screens/MojeRezerwacje.dc.html). */
export function QrIcon({ size = 20, color = colors.text }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={4} y={4} width={6} height={6} rx={1} />
      <Rect x={14} y={4} width={6} height={6} rx={1} />
      <Rect x={4} y={14} width={6} height={6} rx={1} />
      <Path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2" />
    </Svg>
  );
}
