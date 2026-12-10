import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { ActionButton } from './ActionButton';

type Props = { onCredential: (credential: string) => void; onCancel: () => void };

/** Tryb demonstracyjny: poświadczenie wpisuje człowiek, nic nie jest czytane z NFC. */
export function NfcSimulation({ onCredential, onCancel }: Props) {
  const [credential, setCredential] = useState('');

  return (
    <View style={styles.container}>
      <Text style={styles.warning}>SYMULACJA NFC — to nie jest odczyt z urządzenia</Text>
      <TextInput
        accessibilityLabel="Testowe poświadczenie"
        placeholder="Wklej testowe poświadczenie"
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        value={credential}
        onChangeText={setCredential}
        style={styles.input}
      />
      <ActionButton
        label="Wyślij do weryfikacji"
        onPress={() => {
          if (credential.trim()) onCredential(credential.trim());
        }}
      />
      <ActionButton label="Anuluj" onPress={onCancel} secondary />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  warning: { backgroundColor: '#fef3c7', color: '#92400e', fontWeight: '700', padding: 12, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: '#9ca3af', borderRadius: 8, padding: 14, fontSize: 17 },
});
