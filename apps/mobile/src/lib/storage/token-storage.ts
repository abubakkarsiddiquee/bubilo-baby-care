
import * as SecureStore from 'expo-secure-store';

const TOKEN_STORAGE_KEY = 'bubilo.auth.tokens';

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
};

export async function saveTokens(
  tokens: StoredTokens,
): Promise<void> {
  await SecureStore.setItemAsync(
    TOKEN_STORAGE_KEY,
    JSON.stringify(tokens),
  );
}

export async function getTokens(): Promise<StoredTokens | null> {
  const value = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);

  if (!value) {
    return null;
  }

  try {
    const tokens: unknown = JSON.parse(value);

    if (
      typeof tokens === 'object' &&
      tokens !== null &&
      'accessToken' in tokens &&
      'refreshToken' in tokens &&
      typeof tokens.accessToken === 'string' &&
      typeof tokens.refreshToken === 'string'
    ) {
      return {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
}
