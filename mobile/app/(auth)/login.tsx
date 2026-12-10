import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { isValidEmail } from '@/auth/validation';
import { Button, ErrorMessage, Screen, TextField, colors, errorMessage, fontSize } from '@/components/ui';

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
    <Screen scroll>
      <Text style={styles.title}>Sport po dzwonku</Text>
      <Text style={styles.subtitle}>Zaloguj się, aby rezerwować szkolne obiekty sportowe.</Text>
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
      <Button title="Zaloguj się" onPress={handleSubmit} loading={submitting} />
      <Link href="/register" style={styles.link}>
        Nie masz konta? Zarejestruj się
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.textMuted },
  link: { color: colors.primary, fontSize: fontSize.md, textAlign: 'center', paddingVertical: 8 },
});
