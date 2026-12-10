import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { forgetAllCredentials } from '@/features/access/credentials';

import * as authApi from '../api/auth';
import { ApiError, setAuthToken, setUnauthorizedHandler } from '../api/client';
import type { LoginRequest, RegisterRequest, User } from '../api/types';

const TOKEN_KEY = 'auth_token';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'error';

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  /** Komunikat błędu startu sesji (np. brak połączenia przy GET /auth/me). */
  error: string | null;
  login: (body: LoginRequest) => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  /** Ponawia GET /auth/me po błędzie startu. */
  reload: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Wspólne dla wylogowania ręcznego i wymuszonego przez 401: bez tokena i bez zapisanych kodów wejścia.
  const clearSession = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    setStatus('signedOut');
    await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), forgetAllCredentials()]);
  }, []);

  const reload = useCallback(async () => {
    setStatus('loading');
    setError(null);
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) {
      setStatus('signedOut');
      return;
    }
    setAuthToken(token);
    try {
      setUser(await authApi.getMe());
      setStatus('signedIn');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await clearSession();
        return;
      }
      setError(e instanceof ApiError ? e.message : 'Nie udało się wczytać sesji.');
      setStatus('error');
    }
  }, [clearSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession();
    });
    void reload();
    return () => setUnauthorizedHandler(null);
  }, [reload, clearSession]);

  const startSession = useCallback(async (token: string, nextUser: User) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    setAuthToken(token);
    setUser(nextUser);
    setError(null);
    setStatus('signedIn');
  }, []);

  const login = useCallback(
    async (body: LoginRequest) => {
      const res = await authApi.login(body);
      await startSession(res.token, res.user);
    },
    [startSession],
  );

  const register = useCallback(
    async (body: RegisterRequest) => {
      const res = await authApi.register(body);
      await startSession(res.token, res.user);
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    // Token odczytany przed wyczyszczeniem — serwer unieważnia sesję w tle, apka nie czeka na sieć.
    const pending = authApi.logout();
    await clearSession();
    pending.catch(() => {
      // Wylogowanie lokalne już się udało; brak połączenia z serwerem nie jest błędem dla użytkownika.
    });
  }, [clearSession]);

  const value = useMemo(
    () => ({ status, user, error, login, register, logout, reload }),
    [status, user, error, login, register, logout, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth musi być użyty wewnątrz <AuthProvider>.');
  return ctx;
}
