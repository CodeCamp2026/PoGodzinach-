import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../api/client';
import { activateDirector } from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';

const MIN_PASSWORD_LENGTH = 8;

// Aktywacja konta dyrektora jednorazowym tokenem od MOSiR (ARCHITECTURE.md §9.2).
export function ActivatePage() {
  const [form, setForm] = useState({ activationToken: '', email: '', firstName: '', lastName: '', password: '', password2: '' });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < MIN_PASSWORD_LENGTH) return setError(`Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`);
    if (form.password !== form.password2) return setError('Hasła nie są takie same.');
    setError(null);
    setSubmitting(true);
    try {
      await activateDirector({
        activationToken: form.activationToken.trim(),
        email: form.email.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        password: form.password,
      });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <main className="auth-page">
        <div className="card auth-card">
          <h1>Konto aktywne</h1>
          <p>Możesz się teraz zalogować swoim adresem email i hasłem.</p>
          <Link to="/login">Przejdź do logowania</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit}>
        <h1>Aktywacja konta dyrektora</h1>
        <label>
          Token aktywacyjny od MOSiR
          <input value={form.activationToken} onChange={set('activationToken')} required />
        </label>
        <label>
          Imię
          <input value={form.firstName} onChange={set('firstName')} required />
        </label>
        <label>
          Nazwisko
          <input value={form.lastName} onChange={set('lastName')} required />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} required autoComplete="username" />
        </label>
        <label>
          Hasło
          <input type="password" value={form.password} onChange={set('password')} required autoComplete="new-password" />
        </label>
        <label>
          Powtórz hasło
          <input type="password" value={form.password2} onChange={set('password2')} required autoComplete="new-password" />
        </label>
        <ErrorBox message={error} />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Aktywowanie…' : 'Aktywuj konto'}
        </button>
        <Link to="/login">Wróć do logowania</Link>
      </form>
    </main>
  );
}
