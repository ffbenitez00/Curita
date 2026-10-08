import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { USUARIOS_KEY } from '@/hooks/useUsuarios';
import { mensajeDeError } from '@/lib/api-errors';
import { ApiError } from '@/lib/http';
import {
  agregarRol as agregarRolRequest,
  actualizar as actualizarRequest,
  crear as crearRequest,
  darDeBaja as darDeBajaRequest,
  quitarRol as quitarRolRequest,
  reactivar as reactivarRequest,
} from '@/services/usuario.service';
import type {
  ActualizarUsuarioRequest,
  AgregarRolRequest,
  CrearUsuarioRequest,
} from '@/types/usuario';

type Contexto = { idUsuario: string; hospitalId: string };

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
      return queryClient.invalidateQueries({ queryKey: [USUARIOS_KEY] });
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: fallo,
        description: mensajeDeError(error),
      });
    },
  });

  const crear = useMutation({
    mutationFn: ({
      hospitalId,
      payload,
    }: {
      hospitalId: string;
      payload: CrearUsuarioRequest;
    }) => crearRequest(hospitalId, payload),
    ...onOk(
      'Usuario creado',
      'El usuario quedó activo con los roles seleccionados.',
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
      'El rol quedó asignado en este hospital.',
      'No se pudo agregar el rol',
    ),
  });

  const quitarRol = useMutation({
    mutationFn: ({ idUsuario, hospitalId, rol }: Contexto & { rol: string }) =>
      quitarRolRequest(idUsuario, hospitalId, rol),
    ...onOk(
      'Rol quitado',
      'El rol se dio de baja en este hospital.',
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

  return { crear, actualizar, agregarRol, quitarRol, darDeBaja, reactivar };
}
