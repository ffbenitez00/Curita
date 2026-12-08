import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { USUARIOS_KEY } from '@/hooks/useUsuarios';
import { toastDeError } from '@/lib/toast-errores';
import { ApiError } from '@/lib/http';
import {
  agregarRol as agregarRolRequest,
  actualizar as actualizarRequest,
  crear as crearRequest,
  darDeBaja as darDeBajaRequest,
  quitarRol as quitarRolRequest,
  reactivar as reactivarRequest,
  resetearPassword as resetearPasswordRequest,
} from '@/services/usuario.service';
import type {
  ActualizarUsuarioRequest,
  AgregarRolRequest,
  CrearUsuarioRequest,
  ResetPasswordUsuarioRequest,
} from '@/types/usuario';

type Contexto = { idUsuario: string; hospitalId?: string };

/**
 * Mutaciones de usuarios. Todas invalidan `['usuarios']` para que la tabla y el
 * detalle se refresquen sin importar desde donde se disparo la accion.
 */
export function useUsuariosMutations() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const onOk = (titulo: string, exito: string, fallo: string) => ({
    onSuccess: () => {
      showToast({ type: 'success', title: titulo, description: exito });
      // Los roles/estado de una cuenta pueden cambiar la sesión visible
      // (incluida la del propio actor): además de la lista, se refresca `me`.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [USUARIOS_KEY] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
      ]);
    },
    onError: (error: ApiError) => {
      showToast(toastDeError(fallo, error));
    },
  });

  const crear = useMutation({
    mutationFn: ({
      hospitalId,
      payload,
    }: {
      hospitalId?: string;
      payload: CrearUsuarioRequest;
    }) => crearRequest(hospitalId, payload),
    ...onOk(
      'Usuario creado',
      'La cuenta quedó activa con su rol inicial.',
      'No se pudo crear el usuario',
    ),
  });

  const actualizar = useMutation({
    mutationFn: ({
      idUsuario,
      hospitalId,
      payload,
    }: Contexto & { payload: ActualizarUsuarioRequest }) =>
      actualizarRequest(idUsuario, hospitalId, payload),
    ...onOk(
      'Usuario actualizado',
      'Los datos de la persona quedaron guardados.',
      'No se pudo actualizar el usuario',
    ),
  });

  const agregarRol = useMutation({
    mutationFn: ({
      idUsuario,
      hospitalId,
      payload,
    }: Contexto & { payload: AgregarRolRequest }) =>
      agregarRolRequest(idUsuario, hospitalId, payload),
    ...onOk(
      'Rol agregado',
      'La autorización quedó registrada.',
      'No se pudo agregar el rol',
    ),
  });

  const quitarRol = useMutation({
    mutationFn: ({
      idUsuario,
      hospitalId,
      idAsignacion,
    }: Contexto & { idAsignacion: string }) =>
      quitarRolRequest(idUsuario, hospitalId, idAsignacion),
    ...onOk(
      'Rol revocado',
      'La autorización quedó revocada y auditada.',
      'No se pudo quitar el rol',
    ),
  });

  const darDeBaja = useMutation({
    mutationFn: ({ idUsuario, hospitalId }: Contexto) =>
      darDeBajaRequest(idUsuario, hospitalId),
    ...onOk(
      'Usuario dado de baja',
      'El usuario ya no puede iniciar sesión.',
      'No se pudo dar de baja al usuario',
    ),
  });

  const reactivar = useMutation({
    mutationFn: ({ idUsuario, hospitalId }: Contexto) =>
      reactivarRequest(idUsuario, hospitalId),
    ...onOk(
      'Usuario reactivado',
      'El usuario vuelve a estar activo.',
      'No se pudo reactivar al usuario',
    ),
  });

  const resetearPassword = useMutation({
    mutationFn: ({
      idUsuario,
      hospitalId,
      payload,
    }: Contexto & { payload: ResetPasswordUsuarioRequest }) =>
      resetearPasswordRequest(idUsuario, hospitalId, payload),
    ...onOk(
      'Contraseña restablecida',
      'El usuario deberá cambiarla en su próximo ingreso.',
      'No se pudo restablecer la contraseña',
    ),
  });

  return {
    crear,
    actualizar,
    agregarRol,
    quitarRol,
    darDeBaja,
    reactivar,
    resetearPassword,
  };
}
