import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  dispensar,
  crear,
  listar,
  obtenerDetalle,
} from '@/services/receta.service';
import { LOTES_KEY } from '@/hooks/useLotes';
import type {
  CrearRecetaRequest,
  DispensarRecetaRequest,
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

/**
 * Dispensación contra una receta con el lote elegido. Invalida el stock de lotes
 * (`[LOTES_KEY]` cubre `[LOTES_KEY, 'stock', ...]`) y el listado de recetas: una
 * dispensación parcial baja las pendientes y una total la saca de `disponible`.
 */
export function useDispensarReceta() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: DispensarRecetaRequest;
    }) => dispensar(id, payload),
    onSuccess: (resultado) => {
      showToast({
        type: 'success',
        title: 'Dispensación registrada',
        description: resultado.consumida
          ? 'La receta quedó consumida.'
          : 'El stock del lote se actualizó.',
      });
      queryClient.invalidateQueries({ queryKey: [LOTES_KEY] });
      return queryClient.invalidateQueries({ queryKey: [RECETAS_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo dispensar la receta', error));
    },
  });
}

/**
 * Emisión de una receta (`POST /recetas`, gate `recetas.emitir`). Invalida el
 * listado para que la receta nueva aparezca apenas se vuelve a la tabla.
 */
export function useCrearReceta() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: CrearRecetaRequest) => crear(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Receta emitida',
        description: 'Quedó disponible para dispensar en la farmacia.',
      });
      return queryClient.invalidateQueries({ queryKey: [RECETAS_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo emitir la receta', error));
    },
  });
}
