import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  actualizar as actualizarFarmacoRequest,
  buscar,
  crear as crearFarmacoRequest,
  crearExcipiente as crearExcipienteRequest,
  crearPrincipioActivo as crearPrincipioActivoRequest,
  darDeBaja as darDeBajaFarmacoRequest,
  listarExcipientes,
  listarPrincipiosActivos,
  obtener,
} from '@/services/farmaco.service';
import { CONDICIONES_KEY } from '@/hooks/useCondiciones';
import type {
  ActualizarFarmacoRequest,
  CrearFarmacoRequest,
  ExcipienteListado,
  NombreCatalogoRequest,
  PrincipioActivoListado,
} from '@/types/farmaco';

export const FARMACOS_KEY = 'farmacos';

/** El catálogo cambia poco: se cachea un rato. */
const STALE_TIME = 60 * 1000;

/**
 * Búsqueda del catálogo. Con término filtra por nombre, presentación y
 * laboratorio; la pestaña Catálogo la usa con `permitirVacio` para listar todo
 * paginado cuando no hay texto. Los pickers de otros módulos no lo piden: sin
 * término no disparan la consulta (comparte queryKey con `useBuscarFarmacos` de
 * condiciones).
 */
export function useBuscarFarmacos(
  termino: string,
  opciones?: {
    permitirVacio?: boolean;
    pagina?: number;
    porPagina?: number;
    orden?: string;
    direccion?: 'asc' | 'desc';
    enabled?: boolean;
  },
) {
  const limpio = termino.trim();
  const pagina = opciones?.pagina ?? 1;
  const porPagina = opciones?.porPagina ?? 20;
  const orden = opciones?.orden;
  const direccion = opciones?.direccion;
  const activo =
    (opciones?.enabled ?? true) &&
    (opciones?.permitirVacio === true || limpio.length > 0);
  const query = useQuery({
    queryKey: [
      FARMACOS_KEY,
      'busqueda',
      limpio,
      pagina,
      porPagina,
      orden,
      direccion,
    ],
    queryFn: () => buscar(limpio, { pagina, porPagina, orden, direccion }),
    enabled: activo,
    staleTime: STALE_TIME,
  });

  const total = query.data?.total ?? 0;
  return {
    farmacos: query.data?.filas ?? [],
    total,
    totalPaginas: Math.ceil(total / porPagina),
    isPending: activo && query.isPending,
    isFetching: activo && query.isFetching,
    isError: query.isError,
    error: query.error,
  };
}

/** Ficha completa para la modal: se dispara al elegir una fila del catálogo. */
export function useFarmacoDetalle(
  id: string | null,
  opciones: { enabled?: boolean } = {},
) {
  const enabled = id !== null && (opciones.enabled ?? true);
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'detalle', id],
    queryFn: () => obtener(id as string),
    enabled,
    staleTime: STALE_TIME,
  });

  return {
    detalle: query.data ?? null,
    isPending: enabled ? query.isPending : false,
    isError: query.isError,
    error: query.error,
  };
}

/** Catálogo de principios activos para el alta del fármaco. */
export function usePrincipiosActivos(opciones: { enabled?: boolean } = {}) {
  const enabled = opciones.enabled ?? true;
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'principios-activos'],
    queryFn: listarPrincipiosActivos,
    enabled,
    staleTime: STALE_TIME,
  });

  return {
    principiosActivos: query.data ?? [],
    isPending: enabled ? query.isPending : false,
    isError: query.isError,
    error: query.error,
  };
}

/** Catálogo de excipientes para el alta del fármaco. */
export function useExcipientes(opciones: { enabled?: boolean } = {}) {
  const enabled = opciones.enabled ?? true;
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'excipientes'],
    queryFn: listarExcipientes,
    enabled,
    staleTime: STALE_TIME,
  });

  return {
    excipientes: query.data ?? [],
    isPending: enabled ? query.isPending : false,
    isError: query.isError,
    error: query.error,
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
      showToast(toastDeError('No se pudo crear el fármaco', error));
    },
  });
}

/**
 * Edición del catálogo (`farmacos.gestionar`, solo SUPER_ADMIN global). Se
 * invalidan el listado y las condiciones porque el fármaco puede aparecer en
 * `contraindicadoCon` de otros.
 */
export function useActualizarFarmaco() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: ActualizarFarmacoRequest;
    }) => actualizarFarmacoRequest(id, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Fármaco actualizado',
        description: 'Los cambios quedaron guardados en el catálogo.',
      });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [FARMACOS_KEY] }),
        queryClient.invalidateQueries({ queryKey: [CONDICIONES_KEY] }),
      ]);
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo actualizar el fármaco', error));
    },
  });
}

/** Baja lógica del catálogo (solo SUPER_ADMIN global). */
export function useDarDeBajaFarmaco() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id: string) => darDeBajaFarmacoRequest(id),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Fármaco dado de baja',
        description: 'El fármaco salió del catálogo activo.',
      });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [FARMACOS_KEY] }),
        queryClient.invalidateQueries({ queryKey: [CONDICIONES_KEY] }),
      ]);
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo dar de baja el fármaco', error));
    },
  });
}

/**
 * Alta inline de un principio activo desde el modal de fármaco. Ademas de
 * invalidar, siembra el cache con la fila nueva para que el picker muestre su
 * nombre sin esperar al refetch.
 */
export function useCrearPrincipioActivo() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: NombreCatalogoRequest) =>
      crearPrincipioActivoRequest(payload),
    onSuccess: (data, variables) => {
      queryClient.setQueryData<PrincipioActivoListado[]>(
        [FARMACOS_KEY, 'principios-activos'],
        (prev) => [...(prev ?? []), { id: data.id, nombre: variables.nombre }],
      );
      showToast({
        type: 'success',
        title: 'Principio activo creado',
        description: 'Quedó disponible en el catálogo.',
      });
      return queryClient.invalidateQueries({
        queryKey: [FARMACOS_KEY, 'principios-activos'],
      });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo crear el principio activo', error));
    },
  });
}

/** Alta inline de un excipiente desde el modal de fármaco. */
export function useCrearExcipiente() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: NombreCatalogoRequest) =>
      crearExcipienteRequest(payload),
    onSuccess: (data, variables) => {
      queryClient.setQueryData<ExcipienteListado[]>(
        [FARMACOS_KEY, 'excipientes'],
        (prev) => [...(prev ?? []), { id: data.id, nombre: variables.nombre }],
      );
      showToast({
        type: 'success',
        title: 'Excipiente creado',
        description: 'Quedó disponible en el catálogo.',
      });
      return queryClient.invalidateQueries({
        queryKey: [FARMACOS_KEY, 'excipientes'],
      });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo crear el excipiente', error));
    },
  });
}
