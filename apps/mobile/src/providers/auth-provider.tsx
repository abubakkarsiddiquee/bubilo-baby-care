
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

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

import type { AuthUser, AuthSession } from '@/features/auth/auth-types';

import { ApiError } from '@/lib/api/client';

import {
  clearTokens,
  getTokens,
  saveTokens,
} from '@/lib/storage/token-storage';

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    name: string,
    email: string,
    password: string,
  ) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (
    email: string,
    otp: string,
    newPassword: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const persistSession = useCallback(
    async (session: AuthSession) => {
      await saveTokens({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });

      setUser(session.user);
    },
    [],
  );

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const tokens = await getTokens();

        if (!tokens) return;

        let refreshed;

        try {
          refreshed = await refreshSession(tokens.refreshToken);
        } catch (error) {
          console.error('SESSION REFRESH FAILED:', error);

          if (
            error instanceof ApiError &&
            (error.status === 401 || error.status === 403)
          ) {
            await clearTokens();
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

          if (active) {
            setUser(currentUser);
          }
        } catch (error) {
          console.error('CURRENT USER RESTORE FAILED:', error);

          if (
            error instanceof ApiError &&
            (error.status === 401 || error.status === 404)
          ) {
            await clearTokens();
          }
        }
      } catch (error) {
        console.error('SESSION RESTORATION FAILED:', error);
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

  const signIn = useCallback(async () => {
    const session = await signInWithGoogle();

    if (session) {
      await persistSession(session);
    }
  }, [persistSession]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const session = await authenticateWithEmail(email, password);
      await persistSession(session);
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
      const session = await verifyEmailAddress(email, otp);
      await persistSession(session);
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
    async (email: string, otp: string, newPassword: string) => {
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
        try {
          await clearTokens();
        } finally {
          setUser(null);
        }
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
