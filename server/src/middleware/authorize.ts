import type { RequestHandler } from 'express';

import { AppError } from '../lib/http-error.js';
import type { UsuarioRolRepository } from '../modules/usuario/usuarioRol.repository.js';

type AuthRepository = Pick<UsuarioRolRepository, 'listarAsignacionesActivas'>;

function forbidden(): AppError {
  return new AppError(
    403,
    'FORBIDDEN',
    'No tenés autorización para realizar esta operación.',
  );
}

function authUsuarioId(res: Parameters<RequestHandler>[1]): string | undefined {
  const auth = res.locals.auth as { usuarioId: string } | undefined;
  return auth?.usuarioId;
}

export function createRequireRole(usuarioRolRepository: AuthRepository) {
  return (rolesPermitidos: string[]): RequestHandler => {
    return async (_req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }
      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const tieneRol = asignaciones.some((asignacion) =>
        rolesPermitidos.includes(asignacion.rolNombre),
      );
      if (!tieneRol) {
        next(forbidden());
        return;
      }
      next();
    };
  };
}

export function createRequireHospitalAccess(
  usuarioRolRepository: AuthRepository,
) {
  return (paramName = 'hospitalId'): RequestHandler => {
    return async (req, res, next) => {
      const usuarioId = authUsuarioId(res);
      const hospitalId = req.params[paramName];
      if (!usuarioId || !hospitalId) {
        next(forbidden());
        return;
      }
      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const tieneAcceso = asignaciones.some(
        (asignacion) => asignacion.idHospital === hospitalId,
      );
      if (!tieneAcceso) {
        next(forbidden());
        return;
      }
      res.locals.hospitalId = hospitalId;
      next();
    };
  };
}

export function createRequireGlobalRole(usuarioRolRepository: AuthRepository) {
  return (rolesPermitidos: string[]): RequestHandler => {
    return async (_req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }
      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const tieneRolGlobal = asignaciones.some(
        (asignacion) =>
          asignacion.idHospital === null &&
          rolesPermitidos.includes(asignacion.rolNombre),
      );
      if (!tieneRolGlobal) {
        next(forbidden());
        return;
      }
      next();
    };
  };
}
