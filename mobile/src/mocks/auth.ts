// MOCK — logowanie bez backendu. Rola zależy od e-maila:
// zawiera "operator" → SCHOOL_OPERATOR, "dyrektor" → SCHOOL_DIRECTOR, "admin" → MOSIR_ADMIN, reszta → USER.
// Dowolne hasło. Token ma postać "mock:<email>", dzięki czemu /auth/me działa po restarcie aplikacji.
import { ApiError } from '../api/client';
import type { AuthResponse, LoginRequest, RegisterRequest, Role, User } from '../api/types';
import type { MockHandler } from './index';

// MOCK
function roleFromEmail(email: string): Role {
  if (email.includes('operator')) return 'SCHOOL_OPERATOR';
  if (email.includes('dyrektor')) return 'SCHOOL_DIRECTOR';
  if (email.includes('admin')) return 'MOSIR_ADMIN';
  return 'USER';
}

// MOCK
function mockUser(email: string, firstName = 'Jan', lastName = 'Testowy'): User {
  const role = roleFromEmail(email);
  return {
    id: '00000000-0000-0000-0000-000000000001',
    email,
    firstName,
    lastName,
    role,
    schoolId: role === 'USER' || role === 'MOSIR_ADMIN' ? null : '00000000-0000-0000-0000-0000000000aa',
  };
}

// MOCK
function session(user: User): AuthResponse {
  return { token: `mock:${user.email}`, user };
}

// MOCK
export const authHandlers: MockHandler[] = [
  {
    method: 'POST',
    path: '/auth/login',
    handle: ({ body }) => {
      const { email, password } = body as LoginRequest;
      if (!password) throw new ApiError('INVALID_CREDENTIALS', 'Nieprawidłowy e-mail lub hasło.', 401);
      return session(mockUser(email));
    },
  },
  {
    method: 'POST',
    path: '/auth/register',
    handle: ({ body }) => {
      const { email, firstName, lastName } = body as RegisterRequest;
      return session(mockUser(email, firstName, lastName));
    },
  },
  {
    method: 'GET',
    path: '/auth/me',
    handle: ({ token }) => {
      if (!token?.startsWith('mock:')) throw new ApiError('UNAUTHORIZED', 'Sesja wygasła.', 401);
      return mockUser(token.slice('mock:'.length));
    },
  },
  { method: 'POST', path: '/auth/logout', handle: () => undefined },
];
