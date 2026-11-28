'use client';

import type { AuthUser } from '@crm/contracts';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

let accessTokenMemory: string | null = null;
let cachedUser: AuthUser | null = null;

export function setAuthSession(token: string, user: AuthUser): void {
  accessTokenMemory = token;
  cachedUser = user;
  if (typeof window !== 'undefined') {
    sessionStorage.setItem('crm_access_token', token);
    sessionStorage.setItem('crm_user', JSON.stringify(user));
  }
}

export function clearAuthSession(): void {
  accessTokenMemory = null;
  cachedUser = null;
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem('crm_access_token');
    sessionStorage.removeItem('crm_user');
  }
}

export function getStoredUser(): AuthUser | null {
  if (cachedUser) return cachedUser;
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem('crm_user');
  if (!raw) return null;
  try {
    cachedUser = JSON.parse(raw) as AuthUser;
    return cachedUser;
  } catch {
    return null;
  }
}

export async function restoreCrmSession(): Promise<AuthUser | null> {
  const existing = getStoredUser();
  if (existing && getAccessToken()) return existing;
  try {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!refreshRes.ok) return null;
    const refreshed = (await refreshRes.json()) as { accessToken: string; user: AuthUser };
    setAuthSession(refreshed.accessToken, refreshed.user);
    return refreshed.user;
  } catch {
    return null;
  }
}

function getAccessToken(): string | null {
  if (accessTokenMemory) return accessTokenMemory;
  if (typeof window === 'undefined') return null;
  accessTokenMemory = sessionStorage.getItem('crm_access_token');
  return accessTokenMemory;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/')) {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      const refreshed = (await refreshRes.json()) as { accessToken: string; user: AuthUser };
      setAuthSession(refreshed.accessToken, refreshed.user);
      return apiFetch<T>(path, options, false);
    }
    clearAuthSession();
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error('Sesión expirada');
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    throw new Error(typeof data.message === 'string' ? data.message : `Error HTTP ${res.status}`);
  }
  return data as T;
}

export function formatVes(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return 'Bs. 0,00';
  return `Bs. ${amount.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
