import { useQuery } from '@tanstack/react-query';

import type { ApiError } from '@/lib/http';
import { listar, obtenerDetalle } from '@/services/receta.service';
import type {
  ListarRecetasQuery,
  ListarRecetasResponse,
  RecetaDetalle,
} from '@/types/receta';

export const RECETAS_KEY = 'recetas';

/** Listado paginado de recetas con ámbito de hospital (`GET /recetas`). */
export function useRecetas(query: ListarRecetasQuery) {
  // Sin hospital (pestaña recién abierta, sin scope aún) la query no se
  // dispara: `GET /recetas` exige `hospitalId` válido y el server devolvería
  // 400.
  const result = useQuery<ListarRecetasResponse, ApiError>({
    queryKey: [RECETAS_KEY, query],
    queryFn: () => listar(query),
    enabled: query.hospitalId !== '',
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
    isPending: result.isPending,
    isError: result.isError,
    refetch: result.refetch,
  };
}

/** Detalle de una receta para imprimir (`GET /recetas/:id`). */
export function useRecetaDetalle(id: string | undefined) {
  return useQuery<RecetaDetalle, ApiError>({
    queryKey: [RECETAS_KEY, 'detalle', id],
    queryFn: () => obtenerDetalle(id as string),
    enabled: Boolean(id),
  });
}
