import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { mensajeDeError } from '@/lib/api-errors';
import type { ApiError } from '@/lib/http';
import {
  asignarEspecialidad as asignarEspecialidadRequest,
  listar,
  listarEspecialidades,
} from '@/services/profesional.service';
import { crear as crearUsuarioRequest } from '@/services/usuario.service';
import { USUARIOS_KEY } from '@/hooks/useUsuarios';
import type { CrearUsuarioRequest } from '@/types/usuario';
import type {
  ListarProfesionalesQuery,
  ListarProfesionalesResponse,
  Profesional,
} from '@/types/profesional';

export const PROFESIONALES_KEY = 'profesionales';

type ProfesionalesResultado = {
  filas: Profesional[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
};

export function useProfesionales(query: ListarProfesionalesQuery) {
  const result = useQuery<ListarProfesionalesResponse, ApiError>({
    queryKey: [PROFESIONALES_KEY, query],
    queryFn: () => listar(query),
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
    } satisfies ProfesionalesResultado,
    isPending: result.isPending,
    isError: result.isError,
    refetch: result.refetch,
  };
}

/** Catálogo de especialidades para el filtro y la asignación. */
export function useEspecialidades(): {
  especialidades: { id: string; nombre: string }[];
  isPending: boolean;
  isError: boolean;
} {
  const query = useQuery({
    queryKey: ['especialidades'],
    queryFn: listarEspecialidades,
    staleTime: 5 * 60 * 1000,
  });

  return {
    especialidades: query.data ?? [],
    isPending: query.isPending,
    isError: query.isError,
  };
}

/**
 * Alta de profesional reutilizando el flujo de usuarios: la moda es la misma,
 * `POST /usuarios` crea persona + roles + subtipo profesional en una tx. Se
 * invalida `['profesionales']` y `['usuarios']` porque ambas listas cambian.
 */
export function useAltaProfesional() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      hospitalId,
      payload,
    }: {
      hospitalId: string;
      payload: CrearUsuarioRequest;
    }) => crearUsuarioRequest(hospitalId, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Profesional dado de alta',
        description: 'La persona quedó registrada con sus roles.',
      });
      void queryClient.invalidateQueries({ queryKey: [PROFESIONALES_KEY] });
      void queryClient.invalidateQueries({ queryKey: [USUARIOS_KEY] });
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudo dar de alta el profesional',
        description: mensajeDeError(error),
      });
    },
  });
}

/** Asignación de especialidad a un médico. */
export function useAsignarEspecialidad() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      idPersona,
      idEspecialidad,
    }: {
      idPersona: string;
      idEspecialidad: string;
    }) => asignarEspecialidadRequest(idPersona, { idEspecialidad }),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Especialidad asignada',
        description: 'La especialidad quedó asociada al médico.',
      });
      return queryClient.invalidateQueries({ queryKey: [PROFESIONALES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudo asignar la especialidad',
        description: mensajeDeError(error),
      });
    },
  });
}
