import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { getToken, setToken } from '../api/client';
import * as api from '../api/endpoints';
import type { CurrentUser, Role } from '../types';

interface AuthState {
  user: CurrentUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

// Ekran startowy dla roli. Mieszkaniec (USER) korzysta z aplikacji mobilnej, nie z panelu.
export function homePathFor(role: Role): string | null {
  switch (role) {
    case 'MOSIR_ADMIN':
      return '/mosir';
    case 'SCHOOL_DIRECTOR':
      return '/school';
    case 'SCHOOL_OPERATOR':
      return '/operator';
    default:
      return null;
  }
}

export const ROLE_LABELS: Record<Role, string> = {
  MOSIR_ADMIN: 'MOSiR',
  SCHOOL_DIRECTOR: 'Dyrektor',
  SCHOOL_OPERATOR: 'Operator wejścia',
  USER: 'Mieszkaniec',
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(() => getToken() !== null);

  // Po odświeżeniu strony odtwarzamy sesję z zapisanego tokenu.
  useEffect(() => {
    if (!getToken()) return;
    api
      .getMe()
      .then((me) => (homePathFor(me.role) ? setUser(me) : setToken(null)))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const { accessToken } = await api.login(email, password);
    setToken(accessToken);
    try {
      const me = await api.getMe();
      setUser(me);
      return me;
    } catch (e) {
      setToken(null);
      throw e;
    }
  }

  async function logout() {
    try {
      await api.logout();
    } finally {
      setToken(null);
      setUser(null);
    }
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth poza AuthProvider');
  return ctx;
}

// Wpuszcza na trasę tylko podane role; resztę odsyła na ich ekran startowy.
// To tylko wygoda UI — uprawnienia i tak sprawdza backend.
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="page">Ładowanie…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homePathFor(user.role) ?? '/login'} replace />;
  return children;
}
