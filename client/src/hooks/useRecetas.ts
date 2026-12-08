import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  actualizar,
  crear,
  crearLote,
  darDeBaja,
  dispensar,
  listar,
  listarEmitidas,
  listarMias,
  obtenerAlertas,
  obtenerDetalle,
} from '@/services/receta.service';
import { HISTORIAL_KEY } from '@/hooks/useHistorial';
import { LOTES_KEY } from '@/hooks/useLotes';
import type {
  ActualizarRecetaRequest,
  AlertasReceta,
  AlertasRecetaQuery,
  CrearRecetaRequest,
  CrearRecetasLoteRequest,
  DispensarRecetaRequest,
  ListarMisEmisionesQuery,
  ListarMisRecetasQuery,
  ListarRecetasQuery,
  ListarRecetasResponse,
  RecetaDetalle,
} from '@/types/receta';

export const RECETAS_KEY = 'recetas';

/** Listado paginado de recetas con ámbito de hospital (`GET /recetas`). */
export function useRecetas(query: ListarRecetasQuery) {
  // Se permite omitir hospitalId cuando se filtra por paciente (dispensación
  // cross-hospital); en vistas con scope hospitalario se pasa hospitalId.
  const enabled = Boolean(query.hospitalId || query.idPaciente);
  const result = useQuery<ListarRecetasResponse, ApiError>({
    queryKey: [RECETAS_KEY, query],
    queryFn: () => listar(query),
    enabled,
  });

  const total = result.data?.total ?? 0;
  const totalPacientes = result.data?.totalPacientes;
  const porPagina = query.porPagina || 1;
  const totalParaPaginas = totalPacientes ?? total;

  return {
    data: {
      filas: result.data?.filas ?? [],
      total,
      totalPacientes,
      pagina: query.pagina,
      porPagina,
      totalPaginas: Math.ceil(totalParaPaginas / porPagina),
    },
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}

/** Portal del paciente: sus recetas de todos los hospitales. */
export function useMisRecetas(query: ListarMisRecetasQuery) {
  const result = useQuery<ListarRecetasResponse, ApiError>({
    queryKey: [RECETAS_KEY, 'mias', query],
    queryFn: () => listarMias(query),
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

/** Vista independiente del médico: solo las recetas que él emitió. */
export function useMisEmisiones(
  query: ListarMisEmisionesQuery,
  opciones: { enabled?: boolean } = {},
) {
  const result = useQuery<ListarRecetasResponse, ApiError>({
    queryKey: [RECETAS_KEY, 'emitidas', query],
    queryFn: () => listarEmitidas(query),
    enabled: opciones.enabled ?? true,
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
 * Alertas de prescripción para el paciente y el fármaco elegidos. Sin ambos
 * datos no se dispara: el server exige los tres parámetros.
 */
export function useAlertasReceta(query: AlertasRecetaQuery) {
  const habilitado = Boolean(
    query.hospitalId && query.idPaciente && query.idFarmaco,
  );

  const result = useQuery<AlertasReceta, ApiError>({
    queryKey: [RECETAS_KEY, 'alertas', query],
    queryFn: () => obtenerAlertas(query),
    enabled: habilitado,
    staleTime: 30 * 1000,
  });

  return {
    alertas: result.data ?? null,
    isPending: habilitado && result.isPending,
    isError: result.isError,
  };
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
      queryClient.invalidateQueries({ queryKey: [RECETAS_KEY] });
      return queryClient.invalidateQueries({ queryKey: [HISTORIAL_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo emitir la receta', error));
    },
  });
}

/**
 * Alta en tanda de las recetas de una consulta. Es una sola mutación para que
 * la atención no deje recetas sueltas si una falla.
 */
export function useCrearRecetasLote() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: CrearRecetasLoteRequest) => crearLote(payload),
    onSuccess: (resultado) => {
      showToast({
        type: 'success',
        title:
          resultado.ids.length === 1
            ? 'Receta emitida'
            : `${resultado.ids.length} recetas emitidas`,
        description: 'Quedaron disponibles para dispensar en la farmacia.',
      });
      queryClient.invalidateQueries({ queryKey: [RECETAS_KEY] });
      return queryClient.invalidateQueries({ queryKey: [HISTORIAL_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudieron emitir las recetas', error));
    },
  });
}

/** Edición de una receta propia, disponible y sin retiros. */
export function useActualizarReceta() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: ActualizarRecetaRequest;
    }) => actualizar(id, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Receta actualizada',
        description: 'Los cambios se guardaron.',
      });
      queryClient.invalidateQueries({ queryKey: [RECETAS_KEY] });
      return queryClient.invalidateQueries({ queryKey: [HISTORIAL_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo actualizar la receta', error));
    },
  });
}

/** Baja lógica de una receta propia y disponible. */
export function useDarDeBajaReceta() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, hospitalId }: { id: string; hospitalId: string }) =>
      darDeBaja(id, hospitalId),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Receta dada de baja',
        description: 'Ya no se puede dispensar.',
      });
      queryClient.invalidateQueries({ queryKey: [RECETAS_KEY] });
      return queryClient.invalidateQueries({ queryKey: [HISTORIAL_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo dar de baja la receta', error));
    },
  });
}
