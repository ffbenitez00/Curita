import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { mensajeDeError } from '@/lib/api-errors';
import type { ApiError } from '@/lib/http';
import {
  listarPermisos,
  listarRoles,
  reemplazarPermisos,
} from '@/services/permiso.service';

export const ROLES_KEY = 'roles';
export const PERMISOS_KEY = 'permisos';

/** La matriz y el catalogo cambian poco: se pueden cachear un rato. */
const STALE_TIME = 5 * 60 * 1000;

export function useRoles() {
  const query = useQuery({
    queryKey: [ROLES_KEY],
    queryFn: listarRoles,
    staleTime: STALE_TIME,
  });

  return {
    roles: query.data?.items ?? [],
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function usePermisos() {
  const query = useQuery({
    queryKey: [PERMISOS_KEY],
    queryFn: listarPermisos,
    staleTime: STALE_TIME,
  });

  return {
    permisos: query.data?.items ?? [],
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/**
 * Escribe la matriz de un rol.
 *
 * El borrador vive en la pagina y no aca: el modal lo arma el usuario chip a
 * chip y solo se manda al confirmar, asi que no hace falta estado global para
 * una edicion a la vez.
 */
export function useReemplazarPermisos() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ idRol, permisos }: { idRol: string; permisos: string[] }) =>
      reemplazarPermisos(idRol, { permisos }),
    onSuccess: async () => {
      showToast({
        type: 'success',
        title: 'Permisos actualizados',
        description: 'La matriz del rol quedó guardada.',
      });
      await queryClient.invalidateQueries({ queryKey: [ROLES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudieron guardar los permisos',
        description: mensajeDeError(error),
      });
    },
  });
}

/**
 * `permiso_rol` no tiene `id_hospital`: cambiar la matriz afecta a todos los
 * hospitales, asi que el server solo deja escribir al `SUPER_ADMIN` global.
 * El cliente replica ese permiso para no mostrar un boton que va a fallar.
 */
export function useEsSuperAdminGlobal(): boolean {
  const { session } = useAuth();

  return (
    session?.roles.some(
      (rol) => rol.nombre === 'SUPER_ADMIN' && rol.idHospital === null,
    ) ?? false
  );
}
