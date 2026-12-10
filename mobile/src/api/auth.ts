import { api } from './client';
import type { AuthResponse, LoginRequest, RegisterRequest, User } from './types';
import { getMockRole, mockAuthResponse, mockUser } from '../mocks/auth'; // MOCK

export function login(body: LoginRequest): Promise<AuthResponse> {
  const mockRole = getMockRole(); // MOCK
  if (mockRole) return Promise.resolve(mockAuthResponse(mockRole, body.email)); // MOCK
  return api<AuthResponse>('/auth/login', { method: 'POST', body });
}

/** Endpoint nie jest jeszcze opisany w ARCHITECTURE.md — zgłoszone backendowi. */
export function register(body: RegisterRequest): Promise<AuthResponse> {
  const mockRole = getMockRole(); // MOCK
  if (mockRole) return Promise.resolve(mockAuthResponse(mockRole, body.email)); // MOCK
  return api<AuthResponse>('/auth/register', { method: 'POST', body });
}

export function getMe(): Promise<User> {
  const mockRole = getMockRole(); // MOCK
  if (mockRole) return Promise.resolve(mockUser(mockRole)); // MOCK
  return api<User>('/auth/me');
}

export function logout(): Promise<void> {
  if (getMockRole()) return Promise.resolve(); // MOCK
  return api<void>('/auth/logout', { method: 'POST' });
}
