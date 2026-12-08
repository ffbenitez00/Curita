import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  actualizar as actualizarLoteRequest,
  crear as crearLoteRequest,
  listar,
  listarStock,
  registrarEstado,
} from '@/services/lote.service';
import type {
  ActualizarLoteRequest,
  CrearLoteRequest,
  EstadoLote,
  ListarLotesQuery,
  ListarLotesResponse,
  ListarStockResponse,
  RegistrarEstadoLoteRequest,
} from '@/types/lote';

export const LOTES_KEY = 'lotes';

export function useLotes(query: ListarLotesQuery) {
  // Sin hospital (pestaña recién abierta, sin scope aún) la query no se dispara:
  // `GET /lotes` exige `hospitalId` válido y el server devolvería 400.
  const result = useQuery<ListarLotesResponse, ApiError>({
    queryKey: [LOTES_KEY, query],
    queryFn: () => listar(query),
    enabled: query.hospitalId !== '',
  });

  const total = result.data?.total ?? 0;
  const porPagina = query.porPagina || 1;

  const enabled = query.hospitalId !== '';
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

/** Alias de invalidación usado por las mutaciones de stock. */
function invalidarLotes(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: [LOTES_KEY] });
}

/**
 * Stock dispensable de un fármaco en el hospital: lotes `disponibles` con saldo,
 * ordenados por vencimiento. Sin hospital o sin fármaco la query no se dispara.
 */
export function useStockLoteFarmaco(
  hospitalId: string,
  idFarmaco: string | null | undefined,
) {
  const result = useQuery<ListarStockResponse, ApiError>({
    queryKey: [LOTES_KEY, 'stock', hospitalId, idFarmaco ?? null],
    queryFn: () => listarStock(hospitalId, idFarmaco as string),
    enabled: hospitalId !== '' && Boolean(idFarmaco),
  });

  const enabled = hospitalId !== '' && Boolean(idFarmaco);
  return {
    lotes: result.data?.lotes ?? [],
    totalDisponible: result.data?.totalDisponible ?? 0,
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}

/** Alta de lote (entrada de stock): gate `lotes.recibir` + rol admin del server. */
export function useAltaLote() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: CrearLoteRequest) => crearLoteRequest(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Lote recibido',
        description: 'La cantidad quedó disponible en el stock del hospital.',
      });
      return invalidarLotes(queryClient);
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo recibir el lote', error));
    },
  });
}

export function useActualizarLote() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: ActualizarLoteRequest;
    }) => actualizarLoteRequest(id, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Lote actualizado',
        description: 'El código de lote fue actualizado.',
      });
      return invalidarLotes(queryClient);
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo actualizar el lote', error));
    },
  });
}

/** Cambio de estado de lote (vencido/defectuoso/descartado/consumido). */
export function useRegistrarEstadoLote() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: RegistrarEstadoLoteRequest;
    }) => registrarEstado(id, payload),
    onSuccess: (_data, variables) => {
      const etiqueta = etiquetaDe(variables.payload.estado);
      showToast({
        type: 'success',
        title: 'Estado actualizado',
        description: `El lote pasó a "${etiqueta}".`,
      });
      return invalidarLotes(queryClient);
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo actualizar el estado', error));
    },
  });
}

function etiquetaDe(estado: EstadoLote): string {
  const ETIQUETAS: Record<EstadoLote, string> = {
    disponible: 'Disponible',
    consumido: 'Consumido',
    vencido: 'Vencido',
    defectuoso: 'Defectuoso',
    descartado: 'Descartado',
  };
  return ETIQUETAS[estado];
}
