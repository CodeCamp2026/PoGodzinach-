import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { MIN_PASSWORD_LENGTH, isValidEmail } from '@/auth/validation';
import { Button, ErrorMessage, Screen, TextField, colors, errorMessage, fontSize, spacing } from '@/components/ui';

type Fields = 'firstName' | 'lastName' | 'email' | 'password' | 'passwordRepeat';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [values, setValues] = useState<Record<Fields, string>>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    passwordRepeat: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Fields, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (field: Fields) => (text: string) => setValues((v) => ({ ...v, [field]: text }));

  async function handleSubmit() {
    const errors: Partial<Record<Fields, string>> = {};
    if (!values.firstName.trim()) errors.firstName = 'Podaj imię.';
    if (!values.lastName.trim()) errors.lastName = 'Podaj nazwisko.';
    if (!isValidEmail(values.email)) errors.email = 'Podaj poprawny adres e-mail.';
    if (values.password.length < MIN_PASSWORD_LENGTH) {
      errors.password = `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`;
    }
    if (values.passwordRepeat !== values.password) errors.passwordRepeat = 'Hasła nie są takie same.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    setError(null);
    try {
      await register({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      router.replace('/');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <Text style={styles.intro}>Konto mieszkańca pozwala rezerwować szkolne obiekty po lekcjach. Rezerwacja kosztuje 0,00 zł.</Text>
      <TextField label="Imię" value={values.firstName} onChangeText={set('firstName')} error={fieldErrors.firstName} autoComplete="given-name" />
      <TextField label="Nazwisko" value={values.lastName} onChangeText={set('lastName')} error={fieldErrors.lastName} autoComplete="family-name" />
      <TextField
        label="E-mail"
        value={values.email}
        onChangeText={set('email')}
        error={fieldErrors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <TextField
        label="Hasło"
        value={values.password}
        onChangeText={set('password')}
        error={fieldErrors.password}
        secureTextEntry
        autoComplete="new-password"
      />
      <TextField
        label="Powtórz hasło"
        value={values.passwordRepeat}
        onChangeText={set('passwordRepeat')}
        error={fieldErrors.passwordRepeat}
        secureTextEntry
        autoComplete="new-password"
      />
      {error && <ErrorMessage message={error} />}
      <Button title="Załóż konto" onPress={handleSubmit} loading={submitting} style={styles.submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: 14 },
  intro: { fontSize: fontSize.body, lineHeight: 22, color: colors.textMuted },
  submit: { marginTop: spacing.sm },
});
