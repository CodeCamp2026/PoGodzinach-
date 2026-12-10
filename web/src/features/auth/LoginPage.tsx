import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { errorMessage } from '../../api/client';
import { MOCK_ACCOUNTS, MOCK_PASSWORD } from '../../api/mock';
import { homePathFor, useAuth } from '../../auth/AuthContext';
import { ErrorBox } from '../../components/Layout';
import { USE_MOCKS } from '../../config';

const NO_PANEL_MESSAGE =
  'To konto nie ma dostępu do panelu. Mieszkańcy korzystają z aplikacji mobilnej, a operatorzy wejścia — z ekranu skanera QR/NFC.';

export function LoginPage() {
  const { user, loading, login, logout } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <p className="page">Ładowanie…</p>;
  const home = user && homePathFor(user.role);
  if (home) return <Navigate to={home} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const me = await login(email.trim(), password);
      const path = homePathFor(me.role);
      if (path) {
        navigate(path, { replace: true });
      } else {
        await logout();
        setError(NO_PANEL_MESSAGE);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit}>
        <h1>Sport po dzwonku</h1>
        <p className="muted">Panel MOSiR i szkół</p>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        </label>
        <label>
          Hasło
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        <ErrorBox message={error} />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Logowanie…' : 'Zaloguj'}
        </button>
        <p className="muted">
          Dyrektor z tokenem od MOSiR? <Link to="/activate">Aktywuj konto</Link>
        </p>
        {USE_MOCKS && (
          <div className="hint">
            Tryb danych testowych. Hasło: <code>{MOCK_PASSWORD}</code>
            <div className="hint-accounts">
              {MOCK_ACCOUNTS.map((a) => (
                <button key={a.email} type="button" className="btn-link" onClick={() => { setEmail(a.email); setPassword(MOCK_PASSWORD); }}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </main>
  );
}
