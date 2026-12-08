import { useQuery } from '@tanstack/react-query';

import type { ApiError } from '@/lib/http';
import { listar } from '@/services/auditoria.service';
import type {
  ListarAuditoriaQuery,
  ListarAuditoriaResponse,
} from '@/types/auditoria';

export const AUDITORIA_KEY = 'auditoria';

export function useAuditoria(
  query: ListarAuditoriaQuery,
  opciones: { enabled?: boolean } = {},
) {
  const enabled = opciones.enabled ?? true;
  const result = useQuery<ListarAuditoriaResponse, ApiError>({
    queryKey: [AUDITORIA_KEY, query],
    queryFn: () => listar(query),
    enabled,
  });

  const total = result.data?.total ?? 0;
  const porPagina = query.porPagina || 1;

  return {
    data: {
      filas: result.data?.filas ?? [],
      total,
      pagina: query.pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina),
    },
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}
