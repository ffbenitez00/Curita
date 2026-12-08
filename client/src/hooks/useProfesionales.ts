import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  asignarEspecialidad as asignarEspecialidadRequest,
  crearProfesional as crearProfesionalRequest,
  disponibilidad as disponibilidadProfesional,
  listarEspecialidades,
  listarProfesionales,
  quitarEspecialidad as quitarEspecialidadRequest,
} from '@/services/profesional.service';
import type {
  CrearProfesionalRequest,
  DisponibilidadProfesional,
  ListarProfesionalesQuery,
  ListarProfesionalesResponse,
} from '@/types/profesional';

export const PROFESIONALES_KEY = 'profesionales';

/** Listado de profesionales con sus especialidades. */
export function useProfesionales(
  query: ListarProfesionalesQuery,
  opciones: { enabled?: boolean } = {},
) {
  const enabled = opciones.enabled ?? true;
  const result = useQuery<ListarProfesionalesResponse, ApiError>({
    queryKey: [PROFESIONALES_KEY, 'list', query],
    queryFn: () => listarProfesionales(query),
    enabled,
  });
  return {
    ...result,
    isPending: enabled ? result.isPending : false,
  };
}

/** Catálogo de especialidades para la asignación en Profesionales. */
export function useEspecialidades(opciones: { enabled?: boolean } = {}): {
  especialidades: { id: string; nombre: string }[];
  isPending: boolean;
  isError: boolean;
  error: ApiError | null;
} {
  const enabled = opciones.enabled ?? true;
  const query = useQuery({
    queryKey: ['especialidades'],
    queryFn: listarEspecialidades,
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  return {
    especialidades: query.data ?? [],
    isPending: enabled ? query.isPending : false,
    isError: query.isError,
    error: (query.error as ApiError | null) ?? null,
  };
}

/** Chequeo DNI-primero: define qué datos pedir para el alta. */
export function useDisponibilidadProfesional() {
  return useMutation<
    DisponibilidadProfesional,
    ApiError,
    { numeroDocumento: string; idHospital?: string }
  >({
    mutationFn: ({ numeroDocumento, idHospital }) =>
      disponibilidadProfesional(numeroDocumento, idHospital),
  });
}

/** Alta DNI-primero de profesional en el hospital en alcance. */
export function useCrearProfesional() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: CrearProfesionalRequest) =>
      crearProfesionalRequest(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Profesional dado de alta',
        description: 'Ya figura en el directorio del hospital.',
      });
      return queryClient.invalidateQueries({ queryKey: [PROFESIONALES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo dar de alta el profesional', error));
    },
  });
}

/**
 * Asignación de especialidad a un médico. Invalida el listado de profesionales
 * porque cada fila muestra las especialidades asignadas.
 */
export function useAsignarEspecialidad() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      idPersona,
      idEspecialidad,
      idHospital,
    }: {
      idPersona: string;
      idEspecialidad: string;
      idHospital?: string;
    }) => asignarEspecialidadRequest(idPersona, { idEspecialidad, idHospital }),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Especialidad asignada',
        description: 'La especialidad quedó asociada al médico.',
      });
      return queryClient.invalidateQueries({ queryKey: [PROFESIONALES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo asignar la especialidad', error));
    },
  });
}

/** Baja de especialidad con la misma autoridad jerárquica que el alta. */
export function useQuitarEspecialidad() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      idPersona,
      idEspecialidad,
      idHospital,
    }: {
      idPersona: string;
      idEspecialidad: string;
      idHospital?: string;
    }) => quitarEspecialidadRequest(idPersona, idEspecialidad, idHospital),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Especialidad dada de baja',
        description: 'Ya no figura en la ficha del profesional.',
      });
      return queryClient.invalidateQueries({ queryKey: [PROFESIONALES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo quitar la especialidad', error));
    },
  });
}
