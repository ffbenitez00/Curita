import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useMe } from '@/hooks/useMe';
import { clearToken, getToken, setToken } from '@/lib/auth-token';
import { ApiError } from '@/lib/http';
import { getMe, signIn as signInRequest } from '@/services/auth.service';
import type { Session, SignInRequest } from '@/types/auth';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  signIn: (input: SignInRequest) => Promise<Session>;
  signOut: () => void;
};

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState(() => getToken() !== null);
  const meQuery = useMe(hasToken);

  const signOut = useCallback(() => {
    clearToken();
    setHasToken(false);
    queryClient.removeQueries({ queryKey: ['auth', 'me'] });
  }, [queryClient]);

  // Un 401 UNAUTHENTICATED de cualquier query o mutación limpia el token y
  // deja la sesión como no autenticada (CA11), sin depender de una query puntual.
  useEffect(() => {
    const handleError = (error: unknown) => {
      if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
        signOut();
      }
    };

    const unsubscribeQueries = queryClient
      .getQueryCache()
      .subscribe((event) => {
        handleError(event.query.state.error);
      });

    const unsubscribeMutations = queryClient
      .getMutationCache()
      .subscribe((event) => {
        handleError(event.mutation?.state.error);
      });

    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient, signOut]);

  const signIn = useCallback(
    async (input: SignInRequest) => {
      const { accessToken } = await signInRequest(input);
      setToken(accessToken);
      setHasToken(true);
      return queryClient.fetchQuery({
        queryKey: ['auth', 'me'],
        queryFn: getMe,
      });
    },
    [queryClient],
  );

  const session = meQuery.data ?? null;
  const status: AuthStatus = !hasToken
    ? 'unauthenticated'
    : meQuery.isPending
      ? 'loading'
      : session
        ? 'authenticated'
        : 'unauthenticated';

  const value = useMemo<AuthContextValue>(
    () => ({ status, session, signIn, signOut }),
    [status, session, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }
  return context;
}
