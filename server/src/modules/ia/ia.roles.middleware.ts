import type { RequestHandler } from 'express';

import { AppError } from '../../lib/http-error.js';
import { ROLES, type RolNombre } from '../rol/rol.constants.js';
import type { UsuarioRolRepository } from '../usuario/usuarioRol.repository.js';

export type RequireRolAsignadoIA = (roles: RolNombre[]) => RequestHandler;

type Dependencias = Pick<UsuarioRolRepository, 'listarAsignacionesActivas'>;

/**
 * Gate específico de las features de IA con rol asignado, no con el rol activo.
 * El servidor resuelve los roles desde `usuario_rol`; el cliente no los manda.
 * No crea permisos nuevos: reutiliza `PERMISO_INSUFICIENTE` como respuesta.
 */
export function createRequireRolAsignadoIA(
  usuarioRolRepository: Dependencias,
): RequireRolAsignadoIA {
  return (roles) => async (_req, res, next) => {
    const usuarioId = res.locals.auth?.usuarioId as string | undefined;
    if (!usuarioId) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));
      return;
    }

    const asignaciones =
      await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
    const habilitado = asignaciones.some((asignacion) =>
      roles.includes(asignacion.rolNombre as RolNombre),
    );
    if (!habilitado) {
      next(
        new AppError(
          403,
          'PERMISO_INSUFICIENTE',
          'Esta función de IA no está habilitada para tus roles.',
        ),
      );
      return;
    }
    next();
  };
}

/** Redacción: requiere que la cuenta tenga el rol `MEDICO` asignado. */
export const ROL_IA_REDACCION: RolNombre[] = [ROLES.MEDICO];

/** Imágenes de lotes: requiere que la cuenta tenga `FARMACEUTA` asignado. */
export const ROL_IA_LOTES: RolNombre[] = [ROLES.FARMACEUTA];
