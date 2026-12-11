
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
  signOutFromGoogle,
} from '@/features/auth/auth-service';

import type { AuthUser } from '@/features/auth/auth-types';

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

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const tokens = await getTokens();

        if (!tokens) {
          return;
        }

        let refreshed;

        try {
          refreshed = await refreshSession(tokens.refreshToken);
        } catch (error) {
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
          if (
            error instanceof ApiError &&
            (error.status === 401 || error.status === 404)
          ) {
            await clearTokens();
          }
        }
      } catch (error) {
        console.error('Session restoration failed:', error);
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

    if (!session) {
      return;
    }

    await saveTokens({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    });

    setUser(session.user);
  }, []);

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
