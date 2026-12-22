import * as SecureStore from 'expo-secure-store';
import type { AuthUser } from '@/features/auth/auth-types';

const TOKEN_STORAGE_KEY = 'bubilo.auth.tokens';
const USER_STORAGE_KEY = 'bubilo.auth.user';

export type StoredTokens = { accessToken: string; refreshToken: string };

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

export async function getTokens(): Promise<StoredTokens | null> {
  const value = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  if (!value) return null;
  try {
    const tokens: unknown = JSON.parse(value);
    if (typeof tokens === 'object' && tokens !== null &&
      'accessToken' in tokens && 'refreshToken' in tokens &&
      typeof tokens.accessToken === 'string' && tokens.accessToken.length > 0 &&
      typeof tokens.refreshToken === 'string' && tokens.refreshToken.length > 0) {
      return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
    }
    return null;
  } catch { return null; }
}

export async function saveStoredUser(user: AuthUser): Promise<void> {
  await SecureStore.setItemAsync(USER_STORAGE_KEY, JSON.stringify(user));
}

export async function getStoredUser(): Promise<AuthUser | null> {
  const value = await SecureStore.getItemAsync(USER_STORAGE_KEY);
  if (!value) return null;
  try {
    const user: unknown = JSON.parse(value);
    if (typeof user === 'object' && user !== null &&
      'id' in user && 'email' in user && 'name' in user &&
      typeof user.id === 'string' && typeof user.email === 'string' &&
      typeof user.name === 'string') return user as AuthUser;
    return null;
  } catch { return null; }
}

export async function clearStoredUser(): Promise<void> {
  await SecureStore.deleteItemAsync(USER_STORAGE_KEY);
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
}

export async function clearAuthStorage(): Promise<void> {
  await Promise.all([clearTokens(), clearStoredUser()]);
}
