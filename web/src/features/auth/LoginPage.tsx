import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { errorMessage } from '../../api/client';
import { homePathFor, useAuth } from '../../auth/AuthContext';
import { BrandMark, MosirLogo } from '../../components/Brand';
import { ErrorBox } from '../../components/Layout';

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
        <div className="auth-brand">
          <BrandMark size={64} />
          <h1>Sport po dzwonku</h1>
          <p className="muted">Panel MOSiR i szkół</p>
        </div>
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
      </form>
      <footer className="auth-footer">
        <MosirLogo height={34} />
      </footer>
    </main>
  );
}
