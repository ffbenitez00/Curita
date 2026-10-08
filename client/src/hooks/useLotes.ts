import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { mensajeDeError } from '@/lib/api-errors';
import type { ApiError } from '@/lib/http';
import {
  crear as crearLoteRequest,
  listar,
  registrarEstado,
  registrarRetiro,
} from '@/services/lote.service';
import type {
  CrearLoteRequest,
  EstadoLote,
  ListarLotesQuery,
  ListarLotesResponse,
  RegistrarEstadoLoteRequest,
  RegistrarRetiroRequest,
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

/** Alias de invalidación usado por las tres mutaciones de stock. */
function invalidarLotes(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: [LOTES_KEY] });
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
      showToast({
        type: 'error',
        title: 'No se pudo recibir el lote',
        description: mensajeDeError(error),
      });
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
      showToast({
        type: 'error',
        title: 'No se pudo actualizar el estado',
        description: mensajeDeError(error),
      });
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

/** Retiro/despacho de stock de un lote disponible: gate `lotes.despachar`. */
export function useRegistrarRetiro() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: RegistrarRetiroRequest;
    }) => registrarRetiro(id, payload),
    onSuccess: (_data, variables) => {
      showToast({
        type: 'success',
        title: 'Retiro registrado',
        description: `Se descontaron ${variables.payload.cantidad} unidades del lote.`,
      });
      return invalidarLotes(queryClient);
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudo registrar el retiro',
        description: mensajeDeError(error),
      });
    },
  });
}
