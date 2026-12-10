import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { useLoad } from '../../lib/useLoad';
import type { Member } from '../../types';

const ROLE_LABELS: Record<Member['role'], string> = { DIRECTOR: 'Dyrektor', OPERATOR: 'Operator wejścia' };

// W-007: dyrektor nadaje i odbiera pracownikom rolę operatora wejścia.
// Operator ma tylko ekran QR/NFC — bez dodatkowych uprawnień do konfiguracji.
export function OperatorsSection({ schoolId }: { schoolId: string }) {
  const load = useLoad(() => api.listMembers(schoolId), [schoolId]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSaving(true);
    try {
      const member = await api.addOperator(schoolId, email.trim());
      setInfo(`${member.firstName} ${member.lastName} jest teraz operatorem wejścia.`);
      setEmail('');
      void load.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(member: Member) {
    if (!confirm(`Odebrać ${member.firstName} ${member.lastName} dostęp operatora wejścia?`)) return;
    setError(null);
    setInfo(null);
    try {
      await api.removeMember(schoolId, member.userId);
      void load.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <section>
      <h2>Operatorzy wejścia</h2>
      <p className="muted">
        Operator widzi wyłącznie ekran skanowania QR i obsługę NFC. Nie ma dostępu do kalendarza, rezerwacji ani ustawień.
      </p>

      <form className="card inline-form" onSubmit={handleAdd}>
        <label className="inline">
          Email pracownika
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="pracownik@example.pl" />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Dodawanie…' : 'Nadaj rolę operatora'}
        </button>
      </form>
      <p className="muted small">Pracownik musi mieć już konto w systemie.</p>

      <ErrorBox message={load.error ?? error} />
      {info && <p className="success">{info}</p>}
      {load.loading && <p className="muted">Ładowanie…</p>}
      {load.data && (
        <table>
          <thead>
            <tr>
              <th>Imię i nazwisko</th>
              <th>Email</th>
              <th>Rola</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {load.data.map((m) => (
              <tr key={m.userId}>
                <td>{m.firstName} {m.lastName}</td>
                <td>{m.email}</td>
                <td>{ROLE_LABELS[m.role]}</td>
                <td className="actions">
                  {m.role === 'OPERATOR' && (
                    <button type="button" className="btn-danger" onClick={() => handleRemove(m)}>
                      Odbierz dostęp
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
