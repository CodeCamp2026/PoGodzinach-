import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ROLE_LABELS, useAuth } from '../auth/AuthContext';
import { USE_MOCKS } from '../config';

export function Layout({ title, children }: { title: string; children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <header className="topbar">
        <strong>Sport po dzwonku</strong>
        <span className="topbar-title">{title}</span>
        {USE_MOCKS && <span className="badge badge-warn">dane testowe</span>}
        <span className="spacer" />
        {user && (
          <span className="muted">
            {user.firstName} {user.lastName} · {ROLE_LABELS[user.role]}
          </span>
        )}
        <button type="button" className="btn-secondary" onClick={handleLogout}>
          Wyloguj
        </button>
      </header>
      <main className="page">{children}</main>
    </>
  );
}

// Zakładki w obrębie panelu.
export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <nav className="tabs">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className={t.id === active ? 'tab tab-active' : 'tab'}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  return message ? <p className="error" role="alert">{message}</p> : null;
}
