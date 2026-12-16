
import { Platform } from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { apiRequest } from '@/lib/api/client';

import type {
  ApiSuccess,
  AuthSession,
  AuthUser,
} from './auth-types';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

let configured = false;

type RefreshedSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
};

type RegisterResult = {
  email: string;
  requiresVerification?: boolean;
};

type AcceptedResult = {
  accepted: boolean;
};

type PasswordResetResult = {
  email: string;
};

/**
 * Loads Google Sign-In only when a Google authentication
 * action is requested.
 *
 * This prevents Expo Go from crashing during app startup
 * because the native Google Sign-In module is unavailable.
 */
async function getGoogleSignin() {
  if (Platform.OS === 'web') {
    throw new Error(
      'Google Sign-In is currently supported on Android and iOS only.',
    );
  }

  const { GoogleSignin } = await import(
    '@react-native-google-signin/google-signin'
  );

  return GoogleSignin;
}

async function configureGoogleSignIn() {
  const GoogleSignin = await getGoogleSignin();

  if (configured) {
    return GoogleSignin;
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

  return GoogleSignin;
}

function validateAuthSession(session: AuthSession): AuthSession {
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

// ============================================
// Google Authentication
// ============================================

export async function signInWithGoogle(): Promise<AuthSession | null> {
  const GoogleSignin = await configureGoogleSignIn();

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

export async function signOutFromGoogle(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    const GoogleSignin = await getGoogleSignin();
    await GoogleSignin.signOut();
  } catch {
    // Local session cleanup must not depend on Google sign-out.
  }
}

// ============================================
// Email Registration
// ============================================

export async function registerWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<RegisterResult> {
  const response = await apiRequest<ApiSuccess<RegisterResult>>(
    '/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    },
  );

  if (!response.success || !response.data) {
    throw new Error('Unable to create your account.');
  }

  return response.data;
}

// ============================================
// Email Verification
// ============================================

export async function verifyEmail(
  email: string,
  otp: string,
): Promise<AuthSession> {
  const response = await apiRequest<ApiSuccess<AuthSession>>(
    '/auth/verify-email',
    {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    },
  );

  if (!response.success || !response.data) {
    throw new Error('Email verification failed.');
  }

  return validateAuthSession(response.data);
}

export async function resendVerificationOtp(
  email: string,
): Promise<void> {
  const response = await apiRequest<ApiSuccess<AcceptedResult>>(
    '/auth/resend-verification',
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    },
  );

  if (!response.success) {
    throw new Error('Unable to resend verification code.');
  }
}

// ============================================
// Email Login
// ============================================

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthSession> {
  const response = await apiRequest<ApiSuccess<AuthSession>>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
  );

  if (!response.success || !response.data) {
    throw new Error('Email sign-in failed.');
  }

  return validateAuthSession(response.data);
}

// ============================================
// Password Reset
// ============================================

export async function requestPasswordReset(
  email: string,
): Promise<void> {
  const response = await apiRequest<ApiSuccess<AcceptedResult>>(
    '/auth/forgot-password',
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    },
  );

  if (!response.success) {
    throw new Error('Unable to process password reset request.');
  }
}

export async function resetPassword(
  email: string,
  otp: string,
  newPassword: string,
): Promise<PasswordResetResult> {
  const response = await apiRequest<ApiSuccess<PasswordResetResult>>(
    '/auth/reset-password',
    {
      method: 'POST',
      body: JSON.stringify({ email, otp, newPassword }),
    },
  );

  if (!response.success || !response.data) {
    throw new Error('Unable to reset your password.');
  }

  return response.data;
}

// ============================================
// Session Management
// ============================================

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

// ============================================
// Current User
// ============================================

export async function getCurrentUser(
  accessToken: string,
): Promise<AuthUser> {
  const response = await apiRequest<ApiSuccess<AuthUser>>(
    '/users/me',
    { method: 'GET' },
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

// ============================================
// Backend Logout
// ============================================

export async function logoutFromBackend(
  refreshToken: string,
): Promise<void> {
  await apiRequest('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}
