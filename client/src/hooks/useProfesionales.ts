import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { USUARIOS_KEY } from '@/hooks/useUsuarios';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  asignarEspecialidad as asignarEspecialidadRequest,
  listarEspecialidades,
} from '@/services/profesional.service';

/** Catálogo de especialidades para la asignación en Profesionales. */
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
 * Asignación de especialidad a un médico. Invalida `['usuarios']` porque la
 * fila del listado muestra las especialidades asignadas.
 */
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
      return queryClient.invalidateQueries({ queryKey: [USUARIOS_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo asignar la especialidad', error));
    },
  });
}
