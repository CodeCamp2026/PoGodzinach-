import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { isValidEmail } from '@/auth/validation';
import { BrandLogo, Button, ErrorMessage, Screen, TextField, colors, errorMessage, fontSize, spacing } from '@/components/ui';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    const errors: typeof fieldErrors = {};
    if (!isValidEmail(email)) errors.email = 'Podaj poprawny adres e-mail.';
    if (!password) errors.password = 'Podaj hasło.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    setError(null);
    try {
      await login({ email: email.trim(), password });
      router.replace('/');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.content}>
      <View style={styles.hero}>
        <BrandLogo />
        <Text style={styles.title} accessibilityRole="header">
          Sport po dzwonku
        </Text>
        <Text style={styles.subtitle}>Szkolne boiska, hale i baseny po lekcjach. Rezerwacja za 0,00 zł.</Text>
      </View>

      <View style={styles.form}>
        <TextField
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          error={fieldErrors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <TextField
          label="Hasło"
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password}
          secureTextEntry
          autoComplete="password"
          onSubmitEditing={handleSubmit}
        />
        {error && <ErrorMessage message={error} />}
        <Button title="Zaloguj się" onPress={handleSubmit} loading={submitting} style={styles.submit} />
        <Button title="Załóż konto" variant="secondary" onPress={() => router.push('/register')} />
      </View>

      <Text style={styles.footer}>Dyrektorzy szkół i MOSiR logują się w panelu webowym.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: 72, paddingBottom: spacing.lg, gap: 28 },
  hero: { alignItems: 'center', gap: 14 },
  title: { fontSize: fontSize.hero, fontWeight: '800', letterSpacing: -0.5, color: colors.textMuted, textAlign: 'center' },
  subtitle: { fontSize: fontSize.body, lineHeight: 22, color: colors.textMuted, textAlign: 'center', maxWidth: 290 },
  form: { gap: 10 },
  submit: { marginTop: spacing.sm },
  footer: { marginTop: 'auto', fontSize: fontSize.sm, lineHeight: 19, color: colors.textMuted, textAlign: 'center' },
});
