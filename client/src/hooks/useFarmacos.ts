import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { mensajeDeError } from '@/lib/api-errors';
import type { ApiError } from '@/lib/http';
import {
  buscar,
  crear as crearFarmacoRequest,
  listarExcipientes,
  listarPrincipiosActivos,
  obtener,
} from '@/services/farmaco.service';
import { CONDICIONES_KEY } from '@/hooks/useCondiciones';
import type { CrearFarmacoRequest } from '@/types/farmaco';

export const FARMACOS_KEY = 'farmacos';

/** El catálogo cambia poco: se cachea un rato. */
const STALE_TIME = 60 * 1000;

/**
 * Búsqueda del catálogo. `GET /farmacos` exige un término, así que sin texto
 * no se dispara la consulta. Sirve también a los pickers de otros módulos
 * (comparte queryKey con `useBuscarFarmacos` de condiciones).
 */
export function useBuscarFarmacos(termino: string) {
  const activo = termino.trim().length > 0;
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'busqueda', termino.trim()],
    queryFn: () => buscar(termino.trim()),
    enabled: activo,
    staleTime: STALE_TIME,
  });

  return {
    farmacos: query.data?.filas ?? [],
    isPending: activo && query.isPending,
    isError: query.isError,
  };
}

/** Ficha completa para la modal: se dispara al elegir una fila del catálogo. */
export function useFarmacoDetalle(id: string | null) {
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'detalle', id],
    queryFn: () => obtener(id as string),
    enabled: id !== null,
    staleTime: STALE_TIME,
  });

  return {
    detalle: query.data ?? null,
    isPending: query.isPending,
    isError: query.isError,
  };
}

/** Catálogo de principios activos para el alta del fármaco. */
export function usePrincipiosActivos() {
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'principios-activos'],
    queryFn: listarPrincipiosActivos,
    staleTime: STALE_TIME,
  });

  return {
    principiosActivos: query.data ?? [],
    isPending: query.isPending,
    isError: query.isError,
  };
}

/** Catálogo de excipientes para el alta del fármaco. */
export function useExcipientes() {
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'excipientes'],
    queryFn: listarExcipientes,
    staleTime: STALE_TIME,
  });

  return {
    excipientes: query.data ?? [],
    isPending: query.isPending,
    isError: query.isError,
  };
}

/**
 * Alta de fármaco en el catálogo (`farmacos.gestionar`). No invalida el
 * listado salvo el de condiciones (el término de búsqueda nuevo no está en
 * cache todavía; igual se invalida para que los `contraindicadoCon` fresh).
 */
export function useCrearFarmaco() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: CrearFarmacoRequest) => crearFarmacoRequest(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Fármaco creado',
        description: 'El fármaco quedó disponible en el catálogo.',
      });
      return queryClient.invalidateQueries({ queryKey: [CONDICIONES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudo crear el fármaco',
        description: mensajeDeError(error),
      });
    },
  });
}
