import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  agregarContraindicacionCon,
  agregarContraindicacionEn,
  crear,
  darDeBaja,
  editar,
  listar,
  quitarContraindicacionCon,
  quitarContraindicacionEn,
} from '@/services/condicion.service';
import { buscar, obtener } from '@/services/farmaco.service';
import type {
  CrearCondicionRequest,
  EditarCondicionRequest,
} from '@/types/condicion';

export const CONDICIONES_KEY = 'condiciones';
export const FARMACOS_KEY = 'farmacos';

/** El catálogo cambia poco: se cachea un rato. */
const STALE_TIME = 60 * 1000;

export function useCondiciones(opciones: { enabled?: boolean } = {}) {
  const enabled = opciones.enabled ?? true;
  const query = useQuery({
    queryKey: [CONDICIONES_KEY],
    queryFn: listar,
    enabled,
    staleTime: STALE_TIME,
  });

  return {
    condiciones: query.data ?? [],
    isPending: enabled ? query.isPending : false,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Búsqueda de fármacos para selectores. Por defecto requiere término; con
 * `permitirVacio` carga la primera página aunque el buscador esté vacío.
 */
export function useBuscarFarmacos(
  termino: string,
  opciones?: {
    permitirVacio?: boolean;
    pagina?: number;
    porPagina?: number;
  },
) {
  const limpio = termino.trim();
  const pagina = opciones?.pagina ?? 1;
  const porPagina = opciones?.porPagina ?? 20;
  const activo = opciones?.permitirVacio === true || limpio.length > 0;
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'busqueda', limpio, pagina, porPagina],
    queryFn: () => buscar(limpio, { pagina, porPagina }),
    enabled: activo,
    staleTime: STALE_TIME,
  });

  const total = query.data?.total ?? 0;
  return {
    farmacos: query.data?.filas ?? [],
    total,
    totalPaginas: Math.ceil(total / porPagina),
    isPending: activo && query.isPending,
    isError: query.isError,
  };
}

/**
 * Detalle del fármaco base de la pestana fármaco × fármaco: de ahí salen sus
 * pares. `null` apaga la consulta.
 */
export function useFarmacoDetalle(idFarmaco: string | null) {
  const query = useQuery({
    queryKey: [FARMACOS_KEY, 'detalle', idFarmaco],
    queryFn: () => obtener(idFarmaco as string),
    enabled: idFarmaco !== null,
    staleTime: STALE_TIME,
  });

  return {
    detalle: query.data ?? null,
    isPending: idFarmaco !== null && query.isPending,
    isError: query.isError,
  };
}

/**
 * Mutaciones de condiciones y contraindicaciones. Las del par fármaco ×
 * condición invalidan `['condiciones']` (ahí viaja `contraindicadoEn`); las
 * del par fármaco × fármaco invalidan `['farmacos']` (ahí vive el detalle).
 */
export function useCondicionesMutations() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const onOk = (
    titulo: string,
    exito: string,
    fallo: string,
    clave: string[],
  ) => ({
    onSuccess: () => {
      showToast({ type: 'success', title: titulo, description: exito });
      return queryClient.invalidateQueries({ queryKey: clave });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError(fallo, error));
    },
  });

  const crear_ = useMutation({
    mutationFn: (payload: CrearCondicionRequest) => crear(payload),
    ...onOk(
      'Condición creada',
      'Ya figura en el catálogo.',
      'No se pudo crear la condición',
      [CONDICIONES_KEY],
    ),
  });

  const editar_ = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: EditarCondicionRequest;
    }) => editar(id, payload),
    ...onOk(
      'Condición actualizada',
      'Los cambios quedaron guardados.',
      'No se pudo actualizar la condición',
      [CONDICIONES_KEY],
    ),
  });

  const darDeBaja_ = useMutation({
    mutationFn: (id: string) => darDeBaja(id),
    ...onOk(
      'Condición dada de baja',
      'Dejó de aparecer en el catálogo.',
      'No se pudo dar de baja la condición',
      [CONDICIONES_KEY],
    ),
  });

  const agregarEn = useMutation({
    mutationFn: ({
      idCondicion,
      idFarmaco,
    }: {
      idCondicion: string;
      idFarmaco: string;
    }) => agregarContraindicacionEn(idCondicion, { idFarmaco }),
    ...onOk(
      'Contraindicación agregada',
      'El fármaco quedó marcado como contraindicado.',
      'No se pudo agregar la contraindicación',
      [CONDICIONES_KEY],
    ),
  });

  const quitarEn = useMutation({
    mutationFn: ({
      idCondicion,
      idContraindicado,
    }: {
      idCondicion: string;
      idContraindicado: string;
    }) => quitarContraindicacionEn(idCondicion, idContraindicado),
    ...onOk(
      'Contraindicación quitada',
      'El fármaco dejó de estar contraindicado.',
      'No se pudo quitar la contraindicación',
      [CONDICIONES_KEY],
    ),
  });

  const agregarCon = useMutation({
    mutationFn: ({
      idFarmaco,
      idRelacionado,
    }: {
      idFarmaco: string;
      idRelacionado: string;
    }) => agregarContraindicacionCon(idFarmaco, { idRelacionado }),
    ...onOk(
      'Contraindicación agregada',
      'La pareja de fármacos quedó registrada.',
      'No se pudo agregar la contraindicación',
      [FARMACOS_KEY],
    ),
  });

  const quitarCon = useMutation({
    mutationFn: ({
      idFarmaco,
      idRelacionado,
    }: {
      idFarmaco: string;
      idRelacionado: string;
    }) => quitarContraindicacionCon(idFarmaco, idRelacionado),
    ...onOk(
      'Contraindicación quitada',
      'La pareja de fármacos dejó de estar registrada.',
      'No se pudo quitar la contraindicación',
      [FARMACOS_KEY],
    ),
  });

  return {
    crear: crear_,
    editar: editar_,
    darDeBaja: darDeBaja_,
    agregarContraindicacionEn: agregarEn,
    quitarContraindicacionEn: quitarEn,
    agregarContraindicacionCon: agregarCon,
    quitarContraindicacionCon: quitarCon,
  };
}
