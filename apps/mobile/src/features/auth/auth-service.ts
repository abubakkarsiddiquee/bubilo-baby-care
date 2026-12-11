
import { Platform } from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { apiRequest } from '@/lib/api/client';

import type {
  ApiSuccess,
  AuthSession,
  AuthUser,
} from './auth-types';

const WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

const IOS_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

let configured = false;

type RefreshedSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
};

function configureGoogleSignIn(): void {
  if (Platform.OS === 'web') {
    throw new Error(
      'Google Sign-In is currently supported on Android and iOS only.',
    );
  }

  if (configured) {
    return;
  }

  if (!WEB_CLIENT_ID) {
    throw new Error('Google Web Client ID is missing.');
  }

  if (Platform.OS === 'ios' && !IOS_CLIENT_ID) {
    throw new Error('Google iOS Client ID is missing.');
  }

  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    ...(IOS_CLIENT_ID ? { iosClientId: IOS_CLIENT_ID } : {}),
    offlineAccess: false,
  });

  configured = true;
}

function validateAuthSession(
  session: AuthSession,
): AuthSession {
  if (
    !session ||
    !session.user?.id ||
    !session.user?.email ||
    !session.accessToken ||
    !session.refreshToken ||
    !session.expiresAt
  ) {
    throw new Error('Invalid authentication response from server.');
  }

  return session;
}

export async function signInWithGoogle(): Promise<AuthSession | null> {
  configureGoogleSignIn();

  if (Platform.OS === 'android') {
    await GoogleSignin.hasPlayServices({
      showPlayServicesUpdateDialog: true,
    });
  }

  const result = await GoogleSignin.signIn();

  if (result.type === 'cancelled') {
    return null;
  }

  const idToken =
    result.data.idToken ||
    (await GoogleSignin.getTokens()).idToken;

  if (!idToken) {
    throw new Error('Google did not return an ID token.');
  }

  const response = await apiRequest<ApiSuccess<AuthSession>>(
    '/auth/google',
    {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    },
  );

  if (!response.success || !response.data) {
    throw new Error('Google authentication failed.');
  }

  return validateAuthSession(response.data);
}

export async function refreshSession(
  refreshToken: string,
): Promise<RefreshedSession> {
  const response = await apiRequest<ApiSuccess<RefreshedSession>>(
    '/auth/refresh',
    {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    },
  );

  if (
    !response.success ||
    !response.data?.accessToken ||
    !response.data?.refreshToken ||
    !response.data?.expiresAt
  ) {
    throw new Error('Invalid refresh response from server.');
  }

  return response.data;
}

export async function getCurrentUser(
  accessToken: string,
): Promise<AuthUser> {
  const response = await apiRequest<ApiSuccess<AuthUser>>(
    '/users/me',
    {
      method: 'GET',
    },
    accessToken,
  );

  if (
    !response.success ||
    !response.data?.id ||
    !response.data?.email
  ) {
    throw new Error('Unable to retrieve user profile.');
  }

  return response.data;
}

export async function logoutFromBackend(
  refreshToken: string,
): Promise<void> {
  await apiRequest('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export async function signOutFromGoogle(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    await GoogleSignin.signOut();
  } catch {
    // Local session cleanup must not depend on Google sign-out.
  }
}
