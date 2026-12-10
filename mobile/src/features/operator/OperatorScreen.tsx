import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { canUseOperatorScreen } from './access';
import { ActionButton } from './ActionButton';
import { ChallengeView } from './ChallengeView';
import type { AuthorizedFetch, Direction } from './types';

export type OperatorScreenProps = {
  /** Rola z istniejącej sesji (GET /api/v1/auth/me). */
  systemRole: string;
  /** Obiekt, przy którym stoi operator. */
  facility: { id: string; name?: string };
  /** Musi być tą samą funkcją między renderami, inaczej kod zostanie wydany ponownie. */
  authorizedFetch: AuthorizedFetch;
  /** Powrót lub wylogowanie według wspólnej nawigacji. */
  exit: { label: string; onPress: () => void };
};

export function OperatorScreen({ systemRole, facility, authorizedFetch, exit }: OperatorScreenProps) {
  const [current, setCurrent] = useState<{ direction: Direction; run: number } | null>(null);

  if (!canUseOperatorScreen(systemRole)) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Brak dostępu</Text>
        <ActionButton label={exit.label} onPress={exit.onPress} secondary />
      </View>
    );
  }

  const start = (direction: Direction) => setCurrent({ direction, run: (current?.run ?? 0) + 1 });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Kontrola wejścia</Text>
      {facility.name && <Text style={styles.subtitle}>{facility.name}</Text>}

      {current ? (
        <>
          <Text style={styles.subtitle}>{current.direction === 'ENTRY' ? 'Wejście' : 'Wyjście'}</Text>
          <ChallengeView
            key={current.run}
            authorizedFetch={authorizedFetch}
            facilityId={facility.id}
            direction={current.direction}
            onNext={() => start(current.direction)}
          />
          <ActionButton label="Wróć" onPress={() => setCurrent(null)} secondary />
        </>
      ) : (
        <>
          <ActionButton label="Pokaż kod na wejście" onPress={() => start('ENTRY')} />
          <ActionButton label="Pokaż kod na wyjście" onPress={() => start('EXIT')} />
          <ActionButton label={exit.label} onPress={exit.onPress} secondary />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, gap: 16 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 17, textAlign: 'center' },
});
