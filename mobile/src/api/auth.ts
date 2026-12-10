import { api } from './client';
import type { AuthResponse, LoginRequest, RegisterRequest, User } from './types';

export function login(body: LoginRequest): Promise<AuthResponse> {
  return api<AuthResponse>('/auth/login', { method: 'POST', body });
}

export function register(body: RegisterRequest): Promise<AuthResponse> {
  return api<AuthResponse>('/auth/register', { method: 'POST', body });
}

export function getMe(): Promise<User> {
  return api<User>('/auth/me');
}

export function logout(): Promise<void> {
  return api<void>('/auth/logout', { method: 'POST' });
}
