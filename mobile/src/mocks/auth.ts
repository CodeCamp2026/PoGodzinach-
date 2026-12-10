// MOCK — tymczasowa sesja bez backendu, włączana zmienną EXPO_PUBLIC_MOCK_ROLE w .env
// (USER albo SCHOOL_OPERATOR). Pozwala pozostałym agentom wejść do swoich ekranów,
// zanim backend udostępni /auth. Do usunięcia w M-012.
import type { AuthResponse, Role, User } from '../api/types';

const MOCK_ROLES: Role[] = ['USER', 'SCHOOL_OPERATOR', 'SCHOOL_DIRECTOR', 'MOSIR_ADMIN'];

// MOCK
export function getMockRole(): Role | null {
  const role = process.env.EXPO_PUBLIC_MOCK_ROLE;
  return MOCK_ROLES.find((r) => r === role) ?? null;
}

// MOCK
export function mockUser(role: Role, email = 'demo@example.pl'): User {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    email,
    firstName: 'Demo',
    lastName: role === 'USER' ? 'Mieszkaniec' : 'Operator',
    role,
    schoolId: role === 'USER' ? null : '00000000-0000-0000-0000-0000000000aa',
  };
}

// MOCK
export function mockAuthResponse(role: Role, email?: string): AuthResponse {
  return { token: 'mock-token', user: mockUser(role, email) };
}
