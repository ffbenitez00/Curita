import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import type { ApiError } from '@/lib/http';
import { toastDeError } from '@/lib/toast-errores';
import {
  actualizar,
  crear,
  descargarAdjunto,
  eliminar,
  listar,
  listarCondiciones,
  listarCondicionesCatalogo,
  obtener,
  registrarEstado,
} from '@/services/estudio.service';
import type {
  ActualizarEstudioRequest,
  AdjuntoEstudio,
  CondicionEstudio,
  CondicionPaciente,
  CrearEstudioRequest,
  EstadoEstudio,
  EstadoEstudioActual,
  EstudioDetalle,
  ListarEstudiosQuery,
  ListarEstudiosResponse,
} from '@/types/estudio';
import { PACIENTES_KEY } from './usePacientes';

export const ESTUDIOS_KEY = 'estudios';
export const ESTUDIO_CONDICIONES_KEY = 'estudios-condiciones';

export type EstudiosResultado = {
  filas: ListarEstudiosResponse['filas'];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
};

/** Listado de estudios con paginacion derivada del total. */
export function useEstudios(
  query: ListarEstudiosQuery,
  opciones: { enabled?: boolean } = {},
) {
  const enabled = opciones.enabled ?? true;
  const result = useQuery<ListarEstudiosResponse, ApiError>({
    queryKey: [ESTUDIOS_KEY, query],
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
    } satisfies EstudiosResultado,
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}

/** Detalle con condiciones, archivos e historial. `null` apaga la consulta. */
export function useEstudioDetalle(idEstudio: string | null) {
  const result = useQuery<EstudioDetalle, ApiError>({
    queryKey: [ESTUDIOS_KEY, 'detalle', idEstudio],
    queryFn: () => obtener(idEstudio as string),
    enabled: Boolean(idEstudio),
  });

  return {
    detalle: result.data ?? null,
    isPending: Boolean(idEstudio) && result.isPending,
    isError: result.isError,
    refetch: result.refetch,
  };
}

/** Catálogo global activo que usa el formulario de carga. */
export function useCatalogoCondicionesEstudios(
  opciones: { enabled?: boolean } = {},
) {
  const enabled = opciones.enabled ?? true;
  const result = useQuery<CondicionEstudio[], ApiError>({
    queryKey: [ESTUDIO_CONDICIONES_KEY],
    queryFn: listarCondicionesCatalogo,
    enabled,
    staleTime: 60 * 1000,
  });

  return {
    condiciones: result.data ?? [],
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error,
  };
}

/** Alta y edición del estudio del paciente. */
export function useCrearEstudio() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation<{ id: string }, ApiError, CrearEstudioRequest>({
    mutationFn: crear,
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Estudio enviado',
        description: 'Quedó pendiente de revisión.',
      });
      return queryClient.invalidateQueries({ queryKey: [ESTUDIOS_KEY] });
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo enviar el estudio', error));
    },
  });
}

export function useActualizarEstudio() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation<
    EstudioDetalle,
    ApiError,
    { idEstudio: string; payload: ActualizarEstudioRequest }
  >({
    mutationFn: ({ idEstudio, payload }) => actualizar(idEstudio, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Estudio actualizado',
        description: 'Los cambios quedaron guardados.',
      });
      return queryClient.invalidateQueries({ queryKey: [ESTUDIOS_KEY] });
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo actualizar el estudio', error));
    },
  });
}

export function useEliminarEstudio() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation<void, ApiError, string>({
    mutationFn: eliminar,
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Estudio eliminado',
        description: 'El estudio pendiente ya no figura en tu historial.',
      });
      return queryClient.invalidateQueries({ queryKey: [ESTUDIOS_KEY] });
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo eliminar el estudio', error));
    },
  });
}

function guardarBlob(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}

/**
 * Blob de un adjunto para la página de vista previa (`/adjuntos/...`). Se pide
 * con el token y la vista activa, igual que la descarga.
 */
export function useAdjuntoEstudio(
  idEstudio: string | null,
  idAdjunto: string | null,
) {
  return useQuery({
    queryKey: [ESTUDIOS_KEY, 'adjunto', idEstudio, idAdjunto],
    queryFn: () => descargarAdjunto(idEstudio!, idAdjunto!),
    enabled: Boolean(idEstudio && idAdjunto),
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
  });
}

/** Descarga de un adjunto privado con el token y la vista activa. */
export function useDescargarAdjunto() {
  const { showToast } = useToast();

  return useMutation<
    void,
    ApiError,
    { idEstudio: string; adjunto: AdjuntoEstudio }
  >({
    mutationFn: async ({ idEstudio, adjunto }) => {
      const blob = await descargarAdjunto(idEstudio, adjunto.id);
      guardarBlob(blob, adjunto.nombreOriginal);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo descargar el archivo', error));
    },
  });
}

/** Verificacion del estudio: iniciar revision, aprobar o rechazar. */
export function useRegistrarEstadoEstudio() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation<
    EstadoEstudioActual,
    ApiError,
    { idEstudio: string; estado: EstadoEstudio; observacion?: string | null }
  >({
    mutationFn: ({ idEstudio, estado, observacion }) =>
      registrarEstado(idEstudio, { estado, observacion }),
    onSuccess: (data) => {
      const titulo =
        data.estado === 'aceptado'
          ? 'Estudio aprobado'
          : data.estado === 'rechazado'
            ? 'Estudio rechazado'
            : 'Estudio en revisión';

      showToast({
        type: 'success',
        title: titulo,
        description:
          data.estado === 'aceptado'
            ? 'La condición del paciente quedó materializada.'
            : 'El estado del estudio se actualizó.',
      });

      return queryClient.invalidateQueries({ queryKey: [ESTUDIOS_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo actualizar el estudio', error));
    },
  });
}

/**
 * Condiciones derivadas de los estudios aceptados del paciente. Se usa para
 * mostrarle al verificador el estado clinico que respalda cada estudio.
 */
export function useCondicionesPaciente(idPersona: string | null) {
  const result = useQuery<{ condiciones: CondicionPaciente[] }, ApiError>({
    queryKey: [PACIENTES_KEY, 'condiciones', idPersona],
    queryFn: () => listarCondiciones(idPersona as string),
    enabled: Boolean(idPersona),
  });

  return {
    condiciones: result.data?.condiciones ?? [],
    isPending: result.isPending,
    isError: result.isError,
  };
}
