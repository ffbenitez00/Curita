import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { mensajeDeError } from '@/lib/api-errors';
import { ApiError } from '@/lib/http';
import {
  actualizarPerfil as actualizarPerfilRequest,
  cambiarPassword as cambiarPasswordRequest,
} from '@/services/auth.service';
import type {
  ActualizarPerfilRequest,
  CambiarPasswordRequest,
} from '@/types/auth';

/** Clave de la sesion. El recordatorio de contrasena vive en este dato. */
export const AUTH_ME_KEY = ['auth', 'me'] as const;

/**
 * Mutaciones de la pantalla `/cuenta`. Las dos invalidan `['auth','me']` para que
 * el nombre, el email y `must_change_password` de la sesion queden al dia.
 */
export function useCuentaMutations() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const refrescarSesion = () =>
    queryClient.invalidateQueries({ queryKey: AUTH_ME_KEY });

  const perfil = useMutation({
    mutationFn: (payload: ActualizarPerfilRequest) =>
      actualizarPerfilRequest(payload),
    onSuccess: async () => {
      showToast({
        type: 'success',
        title: 'Perfil actualizado',
        description: 'Tus datos de contacto quedaron guardados.',
      });
      await refrescarSesion();
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudo actualizar el perfil',
        description: mensajeDeError(error),
      });
    },
  });

  const password = useMutation({
    mutationFn: (payload: CambiarPasswordRequest) =>
      cambiarPasswordRequest(payload),
    onSuccess: async () => {
      showToast({
        type: 'success',
        title: 'Contraseña actualizada',
        description: 'A partir de ahora usás la nueva contraseña para entrar.',
      });
      // Invalida la sesion: el server ya dejo `must_change_password` en false y
      // el banner se apaga solo.
      await refrescarSesion();
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudo cambiar la contraseña',
        description: mensajeDeError(error),
      });
    },
  });

  return { perfil, password };
}
