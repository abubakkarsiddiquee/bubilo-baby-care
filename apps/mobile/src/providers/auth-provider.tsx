
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import * as Network from 'expo-network';

import {
  getCurrentUser,
  logoutFromBackend,
  refreshSession,
  signInWithGoogle,
  signInWithEmail as authenticateWithEmail,
  registerWithEmail as createEmailAccount,
  verifyEmail as verifyEmailAddress,
  resendVerificationOtp,
  requestPasswordReset,
  resetPassword as resetAccountPassword,
  signOutFromGoogle,
} from '@/features/auth/auth-service';

import type {
  AuthUser,
  AuthSession,
} from '@/features/auth/auth-types';

import { getBabies } from '@/features/babies/baby-service';
import { syncPendingRecords } from '@/lib/offline/sync-engine';
import { ApiError } from '@/lib/api/client';

import {
  clearAuthStorage,
  getStoredUser,
  getTokens,
  saveStoredUser,
  saveTokens,
} from '@/lib/storage/token-storage';

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (email: string, otp: string, newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isInvalidSessionError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (
      error.status === 401 ||
      error.status === 403 ||
      error.code === 'USER_NOT_FOUND'
    )
  );
}

function isMissingUserError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.code === 'USER_NOT_FOUND'
  );
}

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const persistSession = useCallback(async (session: AuthSession) => {
    await saveTokens({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    });

    await saveStoredUser(session.user);
    setUser(session.user);
  }, []);

  // Restore authentication session.
  useEffect(() => {
    let active = true;
    let invalidSessionConfirmed = false;

    async function clearInvalidAccountSession() {
      invalidSessionConfirmed = true;

      await clearAuthStorage();

      if (active) {
        setUser(null);
      }
    }

    async function restoreSession() {
      try {
        const tokens = await getTokens();

        if (!tokens) {
          return;
        }

        const cachedUser = await getStoredUser();

        // Validate existing access token.
        try {
          const currentUser = await getCurrentUser(tokens.accessToken);

          await saveStoredUser(currentUser);

          if (active) {
            setUser(currentUser);
          }

          return;
        } catch (accessError) {
          if (isMissingUserError(accessError)) {
            await clearInvalidAccountSession();
            return;
          }

          if (!isInvalidSessionError(accessError)) {
            if (active && cachedUser) {
              setUser(cachedUser);
            }

            return;
          }
        }

        // Refresh expired access token.
        let refreshed: Awaited<ReturnType<typeof refreshSession>> | null =
          null;

        try {
          refreshed = await refreshSession(tokens.refreshToken);
        } catch (refreshError) {
          if (isInvalidSessionError(refreshError)) {
            await clearInvalidAccountSession();
          } else if (active && cachedUser) {
            // Preserve cached identity during temporary network failures.
            setUser(cachedUser);
          }

          return;
        }

        if (!refreshed) {
          return;
        }

        await saveTokens({
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
        });

        // Validate refreshed access token.
        try {
          const currentUser = await getCurrentUser(
            refreshed.accessToken,
          );

          await saveStoredUser(currentUser);

          if (active) {
            setUser(currentUser);
          }
        } catch (profileError) {
          if (isInvalidSessionError(profileError)) {
            await clearInvalidAccountSession();
          } else if (active && cachedUser) {
            setUser(cachedUser);
          }
        }
      } catch (error) {
        console.error('SESSION RESTORATION FAILED:', error);

        // Do not restore cached profile after confirmed invalid account.
        if (!invalidSessionConfirmed) {
          const cachedUser = await getStoredUser().catch(() => null);

          if (active && cachedUser) {
            setUser(cachedUser);
          }
        } else if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void restoreSession();

    return () => {
      active = false;
    };
  }, []);

  // Automatically synchronize pending offline records.
  useEffect(() => {
    if (!user || isLoading) {
      return;
    }

    let active = true;
    let syncing = false;

    async function runSync() {
      if (!active || syncing) {
        return;
      }

      syncing = true;

      try {
        const network = await Network.getNetworkStateAsync();

        if (
          !active ||
          network.isConnected !== true ||
          network.isInternetReachable === false
        ) {
          return;
        }

        const tokens = await getTokens();

        if (!active || !tokens?.accessToken) {
          return;
        }

        const babies = await getBabies(tokens.accessToken);

        if (!active || babies.length === 0) {
          return;
        }

        const familyIds = [
          ...new Set(
            babies
              .map((baby) => baby.familyId)
              .filter(
                (familyId): familyId is string =>
                  typeof familyId === 'string' &&
                  familyId.length > 0,
              ),
          ),
        ];

        for (const familyId of familyIds) {
          if (!active) {
            break;
          }

          const result = await syncPendingRecords(
            familyId,
            tokens.accessToken,
          );

          if (result.error) {
            console.warn('OFFLINE SYNC PAUSED:', result.error);
            break;
          }

          if (result.synced > 0) {
            console.info(
              `OFFLINE SYNC: ${result.synced} record(s) synchronized.`,
            );
          }
        }
      } catch (error) {
        console.warn('OFFLINE SYNC UNAVAILABLE:', error);
      } finally {
        syncing = false;
      }
    }

    void runSync();

    const subscription = Network.addNetworkStateListener((state) => {
      if (
        state.isConnected === true &&
        state.isInternetReachable !== false
      ) {
        void runSync();
      }
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [user, isLoading]);

  // Google Sign-In.
  const signIn = useCallback(async () => {
    const session = await signInWithGoogle();

    if (session) {
      await persistSession(session);
    }
  }, [persistSession]);

  // Email and password Sign-In.
  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const session = await authenticateWithEmail(email, password);
      await persistSession(session);
    },
    [persistSession],
  );

  // Email registration.
  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      await createEmailAccount(name, email, password);
    },
    [],
  );

  // Email OTP verification.
  const verifyEmail = useCallback(
    async (email: string, otp: string) => {
      const session = await verifyEmailAddress(email, otp);
      await persistSession(session);
    },
    [persistSession],
  );

  // Resend verification OTP.
  const resendVerification = useCallback(async (email: string) => {
    await resendVerificationOtp(email);
  }, []);

  // Request password reset OTP.
  const forgotPassword = useCallback(async (email: string) => {
    await requestPasswordReset(email);
  }, []);

  // Reset account password.
  const resetPassword = useCallback(
    async (email: string, otp: string, newPassword: string) => {
      await resetAccountPassword(email, otp, newPassword);
    },
    [],
  );

  // Sign out from backend and Google.
  const signOut = useCallback(async () => {
    try {
      const tokens = await getTokens();

      if (tokens?.refreshToken) {
        await logoutFromBackend(tokens.refreshToken);
      }
    } finally {
      try {
        await signOutFromGoogle();
      } finally {
        await clearAuthStorage();
        setUser(null);
      }
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        signIn,
        signInWithEmail,
        registerWithEmail,
        verifyEmail,
        resendVerification,
        forgotPassword,
        resetPassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }

  return context;
}
