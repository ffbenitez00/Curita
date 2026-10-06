import type { RequestHandler } from 'express';

import type { ActorHospital } from '../lib/auth-context.js';
import { AppError } from '../lib/http-error.js';
import type { PacienteRepository } from '../modules/paciente/paciente.repository.js';
import type { PersonaRepository } from '../modules/persona/persona.repository.js';
import type { UsuarioRepository } from '../modules/usuario/usuario.repository.js';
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

/**
 * Express 5 tipa `req.params[x]` como `string | string[]` (params catch-all), y
 * un query puede repetirse. Un hospital es un solo id, asi que se toma el
 * primero.
 */
function primero(valor: unknown): string | undefined {
  if (typeof valor === 'string') {
    return valor;
  }
  if (Array.isArray(valor) && typeof valor[0] === 'string') {
    return valor[0];
  }
  return undefined;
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

export type ActorOpciones = {
  /** Roles que el actor debe tener de forma global (sin hospital). */
  rolGlobal?: string[];
  /** Roles que el actor debe tener, sin importar el hospital. */
  roles?: string[];
  /** Nombre del param de ruta que fija el hospital activo. */
  hospitalIdParam?: string;
  /**
   * Nombre del campo del query que fija el hospital activo. Para rutas donde el
   * hospital viaja en el query en vez de en la URL (`GET /turnos?hospitalId=`).
   */
  hospitalIdQuery?: string;
  /**
   * Nombre del campo del body que fija el hospital activo. Para rutas donde el
   * hospital viaja en el body (`POST /turnos`). Requiere que `validateBody` ya
   * haya corrido.
   */
  hospitalIdBody?: string;
  /**
   * Cuando es `true` y el actor tiene alguno de los roles de la ruta de forma
   * global (sin hospital), se saltea la verificacion de asignacion en el
   * hospital solicitado. Los middlewares que lo activan deben re-validar el
   * alcance en el service: el middleware solo deja pasar, no autoriza.
   */
  permitirAlcanceGlobal?: boolean;
};

export type Actor = ActorHospital;

export type ActorDependencies = {
  usuarioRolRepository: AuthRepository;
  usuarioRepository: Pick<UsuarioRepository, 'buscarActivoPorId'>;
  /**
   * `personaRepository` y `pacienteRepository` forman parte del contrato pero
   * hoy no se consultan: `usuarioRepository.buscarActivoPorId` ya trae
   * `personaId`, que es el `id_persona` del actor. Quedan declarados para que
   * acotar el alcance de un `PACIENTE` no requiera cambiar la firma.
   */
  personaRepository: PersonaRepository;
  pacienteRepository: Pick<PacienteRepository, 'buscarPorUsuario'>;
};

/**
 * Middleware unico de autorizacion: valida rol global, rol y alcance de
 * hospital en una sola pasada, y deja el actor resuelto en `res.locals.actor`.
 *
 * Reemplaza la composicion de `createRequireRole` + `createRequireHospitalAccess`
 * + `createRequireGlobalRole`, que obliga a repetir la consulta de asignaciones
 * en cada middleware encadenado.
 */
export function createRequireActor(deps: ActorDependencies) {
  return ({
    rolGlobal = [],
    roles = [],
    hospitalIdParam,
    hospitalIdQuery,
    hospitalIdBody,
    permitirAlcanceGlobal = false,
  }: ActorOpciones): RequestHandler => {
    return async (req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }

      const asignaciones =
        await deps.usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const nombres = asignaciones.map((asignacion) => asignacion.rolNombre);

      if (rolGlobal.length > 0) {
        const esGlobal = asignaciones.some(
          (asignacion) =>
            asignacion.idHospital === null &&
            rolGlobal.includes(asignacion.rolNombre),
        );
        if (!esGlobal) {
          next(forbidden());
          return;
        }
      }

      if (roles.length > 0 && !roles.some((rol) => nombres.includes(rol))) {
        next(forbidden());
        return;
      }

      // Que un rol cuente como global depende de la ruta: si la pide `rolGlobal`
      // son esos roles, y si no son los mismos que acepta la ruta en `roles`.
      // Sin esto, `permitirAlcanceGlobal` nunca se activaria en las rutas que
      // no declaran `rolGlobal` y el super admin global quedaria sin acceso.
      const rolesGlobales = rolGlobal.length > 0 ? rolGlobal : roles;

      let idHospitalActivo: string | null;
      // El body va primero: en un POST es donde viajan los datos, y un
      // `hospitalId` en el query no debe poder pisar al del body.
      const hospitalSolicitado =
        (hospitalIdBody
          ? primero(
              (res.locals.body as Record<string, unknown>)?.[hospitalIdBody],
            )
          : undefined) ??
        (hospitalIdQuery
          ? primero((req.query as Record<string, unknown>)[hospitalIdQuery])
          : undefined) ??
        (hospitalIdParam ? primero(req.params[hospitalIdParam]) : undefined);

      const esGlobal = asignaciones.some(
        (asignacion) =>
          asignacion.idHospital === null &&
          rolesGlobales.includes(asignacion.rolNombre),
      );

      if (hospitalIdParam || hospitalIdQuery || hospitalIdBody) {
        if (!hospitalSolicitado) {
          next(forbidden());
          return;
        }
        const tieneAcceso =
          (permitirAlcanceGlobal && esGlobal) || // el super admin global no tiene asignacion por hospital
          asignaciones.some(
            (asignacion) => asignacion.idHospital === hospitalSolicitado,
          );
        if (!tieneAcceso) {
          next(forbidden());
          return;
        }
        idHospitalActivo = hospitalSolicitado;
      } else {
        idHospitalActivo =
          asignaciones.find((asignacion) => asignacion.idHospital !== null)
            ?.idHospital ?? null;
      }

      const usuario = await deps.usuarioRepository.buscarActivoPorId(usuarioId);
      res.locals.actor = {
        usuarioId,
        idPersona: usuario?.personaId ?? null,
        roles: nombres,
        rolesGlobal: asignaciones
          .filter((asignacion) => asignacion.idHospital === null)
          .map((asignacion) => asignacion.rolNombre),
        idHospitalActivo,
      };
      next();
    };
  };
}
