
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
    (error.status === 401 || error.status === 403)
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

  // Restore the existing authenticated session.
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const tokens = await getTokens();

        if (!tokens) return;

        const cachedUser = await getStoredUser();

        try {
          const currentUser = await getCurrentUser(
            tokens.accessToken,
          );

          await saveStoredUser(currentUser);

          if (active) {
            setUser(currentUser);
          }

          return;
        } catch (accessError) {
          if (!isInvalidSessionError(accessError)) {
            if (active && cachedUser) {
              setUser(cachedUser);
            }

            return;
          }
        }

        let refreshed;

        try {
          refreshed = await refreshSession(
            tokens.refreshToken,
          );
        } catch (refreshError) {
          if (isInvalidSessionError(refreshError)) {
            await clearAuthStorage();

            if (active) {
              setUser(null);
            }
          } else if (active && cachedUser) {
            setUser(cachedUser);
          }

          return;
        }

        await saveTokens({
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
        });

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
            await clearAuthStorage();

            if (active) {
              setUser(null);
            }
          } else if (active && cachedUser) {
            setUser(cachedUser);
          }
        }
      } catch (error) {
        console.error('SESSION RESTORATION FAILED:', error);

        const cachedUser = await getStoredUser().catch(
          () => null,
        );

        if (active && cachedUser) {
          setUser(cachedUser);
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

        // The active account's babies identify its family.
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
            console.warn(
              'OFFLINE SYNC PAUSED:',
              result.error,
            );

            break;
          }

          if (result.synced > 0) {
            console.info(
              `OFFLINE SYNC: ${result.synced} record(s) synchronized.`,
            );
          }
        }
      } catch (error) {
        // Keep pending records locally if sync is unavailable.
        console.warn('OFFLINE SYNC UNAVAILABLE:', error);
      } finally {
        syncing = false;
      }
    }

    // Try once when the authenticated session becomes available.
    void runSync();

    // Retry automatically when internet connectivity changes.
    const subscription = Network.addNetworkStateListener(
      (state) => {
        if (
          state.isConnected === true &&
          state.isInternetReachable !== false
        ) {
          void runSync();
        }
      },
    );

    return () => {
      active = false;
      subscription.remove();
    };
  }, [user, isLoading]);

  const signIn = useCallback(async () => {
    const session = await signInWithGoogle();

    if (session) {
      await persistSession(session);
    }
  }, [persistSession]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await persistSession(
        await authenticateWithEmail(email, password),
      );
    },
    [persistSession],
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      await createEmailAccount(name, email, password);
    },
    [],
  );

  const verifyEmail = useCallback(
    async (email: string, otp: string) => {
      await persistSession(
        await verifyEmailAddress(email, otp),
      );
    },
    [persistSession],
  );

  const resendVerification = useCallback(
    async (email: string) => {
      await resendVerificationOtp(email);
    },
    [],
  );

  const forgotPassword = useCallback(
    async (email: string) => {
      await requestPasswordReset(email);
    },
    [],
  );

  const resetPassword = useCallback(
    async (
      email: string,
      otp: string,
      newPassword: string,
    ) => {
      await resetAccountPassword(email, otp, newPassword);
    },
    [],
  );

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
    throw new Error(
      'useAuth must be used inside AuthProvider.',
    );
  }

  return context;
}
