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
import { limpiarHistorialAsistente } from '@/lib/preferencias-ia';
import { limpiarRolActivo } from '@/lib/rol-activo';
import { getMe, signIn as signInRequest } from '@/services/auth.service';
import type { Session, SignInRequest } from '@/types/auth';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  signIn: (input: SignInRequest) => Promise<Session>;
  signOut: () => void;
  /** Recarga la sesión después de cambios propios (p. ej. agregar PACIENTE). */
  refreshSession: () => Promise<void>;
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
    // El contexto de vista pertenece a la sesión: no debe sobrevivir al logout.
    localStorage.removeItem('curita.vista.activa');
    limpiarRolActivo();
    // El historial del asistente pertenece a la sesión: no sobrevive al logout.
    limpiarHistorialAsistente();
    // Ningún dato cacheado de esta sesión puede reaparecer con otra cuenta.
    queryClient.clear();
  }, [queryClient]);

  const refreshSession = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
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
      // Los listados pueden haber quedado cacheados de otra sesión o de una
      // vista anterior (p. ej. «Mis estudios» mostrando los de todos). Se
      // descarta el cache para que cada pantalla vuelva a pedir con el token
      // nuevo, sin depender de un F5.
      queryClient.clear();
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
    () => ({ status, session, signIn, signOut, refreshSession }),
    [status, session, signIn, signOut, refreshSession],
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
