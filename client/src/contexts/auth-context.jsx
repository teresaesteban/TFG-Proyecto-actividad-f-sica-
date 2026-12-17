import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { RQ_ME } from '@/constants/react-query';
import { fetchMe, login as loginRequest } from '@/services/auth';
import { getToken, setToken } from '@/services/token';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [token, setTokenState] = useState(getToken);

  const meQuery = useQuery({ queryKey: [RQ_ME, token], queryFn: fetchMe, enabled: !!token, staleTime: Number.POSITIVE_INFINITY });

  const clearSession = useCallback(() => {
    setToken(null);
    setTokenState(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    if (meQuery.error?.status === 401) clearSession();
  }, [meQuery.error, clearSession]);

  /** Abre sesión con la respuesta del servidor ({ token, usuario }): login o registro. */
  const startSession = useCallback(
    ({ token: newToken, usuario }) => {
      setToken(newToken);
      queryClient.setQueryData([RQ_ME, newToken], usuario);
      setTokenState(newToken);
      return usuario;
    },
    [queryClient],
  );

  const login = useCallback(async (correo, contrasena) => startSession(await loginRequest(correo, contrasena)), [startSession]);

  const value = useMemo(
    () => ({
      user: token ? (meQuery.data ?? null) : null,
      isLoading: !!token && meQuery.isPending,
      login,
      startSession,
      logout: clearSession,
    }),
    [token, meQuery.data, meQuery.isPending, login, startSession, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
