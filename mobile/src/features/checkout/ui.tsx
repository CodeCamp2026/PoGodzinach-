// Elementy ekranów rezerwacji krok po kroku (bilety → termin → podsumowanie → dane → płatność).
// Kolory i rozmiary wyłącznie z motywu aplikacji (zielony zamiast niebieskiego z makiety).
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, fontSize, layout, radius, spacing } from '@/components/ui';

export const CHECKOUT_STEPS = ['Wejście', 'Termin', 'Podsumowanie', 'Dane', 'Płatność'] as const;

/** Pasek postępu: 5 odcinków + „Krok X z 5 · nazwa”. `step` liczony od 1. */
export function StepBar({ step }: { step: number }) {
  return (
    <View style={styles.stepWrap} accessibilityRole="progressbar" accessibilityLabel={`Krok ${step} z ${CHECKOUT_STEPS.length}`}>
      <View style={styles.steps}>
        {CHECKOUT_STEPS.map((name, i) => (
          <View key={name} style={[styles.stepSeg, i < step && styles.stepSegOn]} />
        ))}
      </View>
      <Text style={styles.stepName}>
        Krok {step} z {CHECKOUT_STEPS.length} · {CHECKOUT_STEPS[step - 1]}
      </Text>
    </View>
  );
}

/** Dolny pasek: suma + przyciski. */
export function CheckoutFooter({ label, value, children }: { label?: string; value?: string; children: ReactNode }) {
  return (
    <View style={styles.footer}>
      {label !== undefined && (
        <View style={styles.total}>
          <Text style={styles.totalLabel} numberOfLines={2}>
            {label}
          </Text>
          {value !== undefined && <Text style={styles.totalValue}>{value}</Text>}
        </View>
      )}
      {children}
    </View>
  );
}

export function Card({ children, selected = false, style }: { children: ReactNode; selected?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, selected && styles.cardSelected, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.section}>{children.toUpperCase()}</Text>;
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'danger' }) {
  return (
    <View style={[styles.notice, tone === 'danger' && styles.noticeDanger]}>
      <Text style={[styles.noticeText, tone === 'danger' && styles.noticeTextDanger]}>{children}</Text>
    </View>
  );
}

export function FreeBadge() {
  return (
    <View style={styles.free}>
      <Text style={styles.freeText}>BEZPŁATNY</Text>
    </View>
  );
}

export function Row({ label, value, strong = false }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, strong && styles.rowStrong]}>{label}</Text>
      {typeof value === 'string' ? <Text style={[styles.rowValue, strong && styles.rowStrong]}>{value}</Text> : value}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

/** Licznik − n + (np. liczba uczestników grupy). */
export function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number | null; onChange: (n: number) => void }) {
  const canDec = value > min;
  const canInc = max === null || value < max;
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mniej"
        disabled={!canDec}
        onPress={() => onChange(value - 1)}
        hitSlop={6}
        style={[styles.stepBtn, !canDec && styles.dimmed]}
      >
        <Text style={styles.stepSign}>−</Text>
      </Pressable>
      <Text style={styles.stepValue} accessibilityLabel={`${value} osób`}>
        {value}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Więcej"
        disabled={!canInc}
        onPress={() => onChange(value + 1)}
        hitSlop={6}
        style={[styles.stepBtn, !canInc && styles.dimmed]}
      >
        <Text style={styles.stepSign}>+</Text>
      </Pressable>
    </View>
  );
}

/** Pole wyboru z etykietą (cała linia klikalna). */
export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.check}
    >
      <View style={[styles.box, checked && styles.boxOn]}>
        {checked && (
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M5 12.5l4.5 4.5L19 7.5" />
          </Svg>
        )}
      </View>
      <Text style={styles.checkText}>{children}</Text>
    </Pressable>
  );
}

/** Karta wyboru z kółkiem radio (rodzaj wejścia, metoda płatności). */
export function RadioCard({
  selected,
  disabled = false,
  onPress,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onPress?: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, selected, disabled }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.radioCard, selected && styles.cardSelected, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <View style={[styles.radio, selected && styles.radioOn]} />
      <View style={styles.radioBody}>{children}</View>
    </Pressable>
  );
}

/** Plakietka „logo” metody płatności. */
export function PayLogo({ label }: { label: string }) {
  return (
    <View style={styles.logo}>
      <Text style={styles.logoText}>{label}</Text>
    </View>
  );
}

export const checkoutText = StyleSheet.create({
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  type: { fontSize: fontSize.sm, fontWeight: '700', color: colors.greenInk },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
  price: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
});

const styles = StyleSheet.create({
  stepWrap: { paddingHorizontal: spacing.md, paddingTop: spacing.sm + 2, gap: 6, backgroundColor: colors.bg },
  steps: { flexDirection: 'row', gap: spacing.xs },
  stepSeg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  stepSegOn: { backgroundColor: colors.green },
  stepName: { fontSize: fontSize.xs, color: colors.textMuted },
  footer: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  totalLabel: { flexShrink: 1, fontSize: fontSize.sm, color: colors.textMuted },
  totalValue: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  card: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  // Grubsza ramka bez „skakania” treści: padding mniejszy o 1 px.
  cardSelected: { borderWidth: 2, borderColor: colors.green, padding: spacing.md - 1 },
  section: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5, marginBottom: -spacing.sm },
  notice: { borderRadius: radius.md, paddingVertical: spacing.sm + spacing.xs, paddingHorizontal: 14, backgroundColor: colors.greenSoft },
  noticeDanger: { backgroundColor: colors.dangerBackground },
  noticeText: { fontSize: fontSize.sm, lineHeight: 19, color: colors.greenInk },
  noticeTextDanger: { color: colors.redStrong },
  free: { alignSelf: 'flex-start', backgroundColor: colors.greenSoft, borderRadius: radius.round, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  freeText: { fontSize: 11, fontWeight: '800', color: colors.greenInk, letterSpacing: 0.3 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  rowLabel: { fontSize: fontSize.body, color: colors.textMuted },
  rowValue: { flexShrink: 1, textAlign: 'right', fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  rowStrong: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSign: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, marginTop: -2 },
  stepValue: { minWidth: 22, textAlign: 'center', fontSize: fontSize.subtitle, fontWeight: '700', color: colors.text },
  dimmed: { opacity: 0.35 },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 2, minHeight: layout.touchSize, paddingVertical: spacing.xs },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
  checkText: { flex: 1, fontSize: fontSize.body, lineHeight: 21, color: colors.text },
  radioCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + spacing.xs },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.borderStrong },
  radioOn: { borderWidth: 7, borderColor: colors.green },
  radioBody: { flex: 1, gap: spacing.xs },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  logo: {
    width: 52,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 11, fontWeight: '800', color: colors.text },
});
