import type { Request, RequestHandler, Response } from 'express';

import type { ActorHospital } from '../lib/auth-context.js';
import { AppError } from '../lib/http-error.js';
import type { PacienteRepository } from '../modules/paciente/paciente.repository.js';
import type { PermisoRepository } from '../modules/permiso/permiso.repository.js';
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
  if (auth?.usuarioId) {
    return auth.usuarioId;
  }
  // `requireActor` deja el actor en `res.locals.actor`; sirve cuando el
  // middleware de permiso corre con un `authenticate` que no escribio
  // `res.locals.auth` (o antes del requireActor, si alguna ruta lo apila asi).
  const actor = res.locals.actor as { usuarioId: string } | undefined;
  return actor?.usuarioId;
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

/**
 * Header con la vista activa (`${idRol}:${idHospital|global}`). El JWT solo
 * lleva `sub`: el server autoriza por este rol, no por el token.
 */
const HEADER_VISTA = 'x-rol-activo';

/** Vista activa resuelta y validada contra `usuario_rol`. */
export type VistaActiva = {
  idRol: string;
  idHospital: string | null;
  rolNombre: string;
};

/**
 * 403 cuando el usuario tiene roles que cubren la operacion pero no esta
 * seleccionando ninguno de ellos. `rolesSugeridos` son los `idVista` de los
 * roles que sí la cubren; el client las mapea a su nombre con la sesion.
 */
function rolNoSeleccionado(rolesSugeridos: string[] = []): AppError {
  return new AppError(
    403,
    'ROL_NO_SELECCIONADO',
    'Tu rol actual no habilita esta operación. Seleccioná la vista correspondiente.',
    rolesSugeridos.map((idVista) => ({
      field: 'rolSugerido',
      message: idVista,
    })),
  );
}

function parsearIdVista(
  valor: unknown,
): { idRol: string; idHospital: string | null } | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const [idRol, idHospital] = valor.split(':');
  if (!idRol || idHospital === undefined || idHospital === '') {
    return null;
  }
  return { idRol, idHospital: idHospital === 'global' ? null : idHospital };
}

/**
 * Resuelve la vista activa desde `X-Rol-Activo` y valida que la asignacion
 * exacta (`idRol` + `idHospital`, o global con `null`) exista y este activa en
 * `usuario_rol`. Devuelve null si falta el header o la vista no es una
 * asignacion del usuario: en ese caso los middlewares responden 403.
 */
async function resolverVistaActiva(
  req: Request,
  res: Response,
  usuarioId: string,
  usuarioRolRepository: AuthRepository,
): Promise<VistaActiva | null> {
  const parseado = parsearIdVista(req.header(HEADER_VISTA));
  if (!parseado) {
    return null;
  }
  const asignaciones =
    await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
  const asignacion = asignaciones.find(
    (a) => a.idRol === parseado.idRol && a.idHospital === parseado.idHospital,
  );
  if (!asignacion) {
    return null;
  }
  const vista: VistaActiva = {
    idRol: asignacion.idRol,
    idHospital: asignacion.idHospital,
    rolNombre: asignacion.rolNombre,
  };
  res.locals.vistaActiva = vista;
  return vista;
}

export function createRequireRole(usuarioRolRepository: AuthRepository) {
  return (rolesPermitidos: string[]): RequestHandler => {
    return async (req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }
      const vista = await resolverVistaActiva(
        req,
        res,
        usuarioId,
        usuarioRolRepository,
      );
      if (!vista || !rolesPermitidos.includes(vista.rolNombre)) {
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
      const vista = await resolverVistaActiva(
        req,
        res,
        usuarioId,
        usuarioRolRepository,
      );
      if (!vista || vista.idHospital !== hospitalId) {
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
    return async (req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }
      const vista = await resolverVistaActiva(
        req,
        res,
        usuarioId,
        usuarioRolRepository,
      );
      if (
        !vista ||
        vista.idHospital !== null ||
        !rolesPermitidos.includes(vista.rolNombre)
      ) {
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
  /**
   * Permite que la ruta no indique hospital. En ese caso el actor queda con el
   * hospital de su vista activa (puede ser `null` para un rol global, como el
   * portal del paciente que consulta todos los hospitales).
   */
  hospitalIdOpcional?: boolean;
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
 * Operan sobre la vista activa (`X-Rol-Activo`): el actor ES el rol
 * seleccionado, y los demas roles asignados no se consideran. Sin vista o con
 * una vista que no es asignacion del usuario, responde 403 sin llegar al
 * controller.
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
    hospitalIdOpcional = false,
  }: ActorOpciones): RequestHandler => {
    return async (req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }

      const vista = await resolverVistaActiva(
        req,
        res,
        usuarioId,
        deps.usuarioRolRepository,
      );
      if (!vista) {
        next(rolNoSeleccionado());
        return;
      }

      if (rolGlobal.length > 0) {
        const esGlobal =
          vista.idHospital === null && rolGlobal.includes(vista.rolNombre);
        if (!esGlobal) {
          next(forbidden());
          return;
        }
      }

      if (roles.length > 0 && !roles.includes(vista.rolNombre)) {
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

      const esGlobal =
        vista.idHospital === null && rolesGlobales.includes(vista.rolNombre);

      if (hospitalIdParam || hospitalIdQuery || hospitalIdBody) {
        if (!hospitalSolicitado) {
          if (!hospitalIdOpcional) {
            next(forbidden());
            return;
          }
          // Sin hospital explicito el alcance es el de la vista: un rol global
          // (PACIENTE) queda con `null` y el service resuelve el agregado.
          idHospitalActivo = vista.idHospital;
        } else {
          const tieneAcceso =
            (permitirAlcanceGlobal && esGlobal) || // el super admin global no tiene asignacion por hospital
            vista.idHospital === hospitalSolicitado;
          if (!tieneAcceso) {
            next(forbidden());
            return;
          }
          idHospitalActivo = hospitalSolicitado;
        }
      } else {
        idHospitalActivo = vista.idHospital;
      }

      const usuario = await deps.usuarioRepository.buscarActivoPorId(usuarioId);
      res.locals.actor = {
        usuarioId,
        idPersona: usuario?.personaId ?? null,
        roles: [vista.rolNombre],
        rolesGlobal: vista.idHospital === null ? [vista.rolNombre] : [],
        idHospitalActivo,
      };
      next();
    };
  };
}

/** Fábrica de middleware de permiso: `requirePermiso(['usuarios.ver'])`. */
export type RequirePermiso = (
  nombres: string[],
  /**
   * Roles que pueden abrir la vista, además de tener el permiso. Replica la
   * guarda de rol del cliente para permisos compartidos con otras funciones
   * (p. ej. `profesionales.ver` lo usa el médico en "Mis emisiones" pero la
   * vista "Profesionales" es solo de administración).
   */
  roles?: string[],
) => RequestHandler;

export type PermisoDependencies = {
  usuarioRolRepository: Pick<UsuarioRolRepository, 'listarAsignacionesActivas'>;
  permisoRepository: Pick<PermisoRepository, 'listarNombresAgrupadosPorRol'>;
};

/** Id estable de una vista, mismo formato que el client (`lib/vista-utils`). */
function idVistaServer(idRol: string, idHospital: string | null): string {
  return `${idRol}:${idHospital ?? 'global'}`;
}

function permisoInsuficiente(nombres: string[], tiene: string[]): AppError {
  const faltantes = nombres.filter((nombre) => !tiene.includes(nombre));
  return new AppError(
    403,
    'PERMISO_INSUFICIENTE',
    'No tenés los permisos necesarios para realizar esta operación.',
    [
      { field: 'requeridos', message: nombres.join(', ') },
      { field: 'faltantes', message: faltantes.join(', ') },
      { field: 'tiene', message: [...tiene].sort().join(', ') },
    ],
  );
}

/**
 * Autorizacion por permiso y, opcionalmente, por rol de la vista activa
 * (`X-Rol-Activo`). Exige que el rol tenga TODOS los permisos de `nombres` y,
 * si se indica `roles`, que su nombre este en esa lista. Los permisos directos
 * (`usuario_permiso`) y los de otros roles asignados no se consideran.
 *
 * `roles` es la guarda de vista que replica la nav del cliente: hay permisos
 * compartidos entre una vista y otra funcion (por ejemplo `profesionales.ver`
 * lo usa el medico en "Mis emisiones" y tambien habilita la vista
 * "Profesionales", que es solo de administracion). El permiso autoriza la
 * operacion; `roles` acota que vista puede abrirse con el rol activo.
 *
 * - Sin vista activa (o vista que no es asignacion del usuario) y algun rol
 *   asignado cubre los permisos → 403 `ROL_NO_SELECCIONADO` con
 *   `details.rolesSugeridos` (`field: 'rolSugerido'`, `message` = idVista).
 * - Vista activa que no cubre los permisos o el rol permitido pero otro rol
 *   asignado sí → 403 `ROL_NO_SELECCIONADO` con las sugerencias de ese rol.
 * - Ningun rol cubre los permisos → 403 `PERMISO_INSUFICIENTE`.
 * - El rol tiene el permiso pero no esta en `roles` y ningun otro rol lo
 *   habilita → 403 `FORBIDDEN`.
 *
 * Se apila despues de `authenticate` (y en rutas de hospital, despues de
 * `requireActor`, sin reemplazarlo). Publica en `res.locals.permisos` solo los
 * permisos del rol activo, que es lo que el service usa para el alcance de fila
 * (`X.ver` vs `X.ver_todos`).
 *
 * Sin cache entre requests: son las mismas queries baratas de `/auth/me`.
 */
type ContextoPermisos = {
  asignaciones: Awaited<
    ReturnType<AuthRepository['listarAsignacionesActivas']>
  >;
  permisosPorRol: Map<string, string[]>;
  vista: VistaActiva | null;
};

/** Consulta unica de permisos por request, compartida por los dos middlewares. */
async function cargarContextoPermisos(
  req: Request,
  res: Response,
  usuarioId: string,
  deps: PermisoDependencies,
): Promise<ContextoPermisos> {
  const asignaciones =
    await deps.usuarioRolRepository.listarAsignacionesActivas(usuarioId);
  const idsRol = [...new Set(asignaciones.map((a) => a.idRol))];
  const permisosPorRol =
    await deps.permisoRepository.listarNombresAgrupadosPorRol(idsRol);
  const vista = await resolverVistaActiva(
    req,
    res,
    usuarioId,
    deps.usuarioRolRepository,
  );
  return { asignaciones, permisosPorRol, vista };
}

/**
 * Publica `res.locals.permisos` del rol activo sin exigir ningun permiso.
 *
 * Lo usa el asistente de IA: responde segun los permisos efectivos del actor,
 * pero no tiene un permiso propio (`ia.*` no existe). La vista activa sigue
 * siendo obligatoria: sin ella no hay permisos que aplicar.
 */
export function createRequirePermisosActivos(
  deps: PermisoDependencies,
): RequestHandler {
  return async (req, res, next) => {
    const usuarioId = authUsuarioId(res);
    if (!usuarioId) {
      next(forbidden());
      return;
    }
    const { asignaciones, vista, permisosPorRol } =
      await cargarContextoPermisos(req, res, usuarioId, deps);
    if (!vista) {
      next(rolNoSeleccionado());
      return;
    }
    res.locals.permisos = permisosPorRol.get(vista.idRol) ?? [];
    // El asistente necesita saber si la acción pedida la habilita otro rol
    // asignado que no está activo. Se publica desde la BD, nunca desde el
    // cliente: aquí se resuelve la vista y los permisos efectivos.
    res.locals.idVistaActivaIA = idVistaServer(vista.idRol, vista.idHospital);
    res.locals.rolesAsignadosIA = asignaciones.map((asignacion) => ({
      rolNombre: asignacion.rolNombre,
      idVista: idVistaServer(asignacion.idRol, asignacion.idHospital),
      permisos: permisosPorRol.get(asignacion.idRol) ?? [],
    }));
    next();
  };
}

export function createRequirePermiso(
  deps: PermisoDependencies,
): RequirePermiso {
  return (nombres, roles) => {
    return async (req, res, next) => {
      if (nombres.length === 0) {
        next();
        return;
      }
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }

      const { asignaciones, permisosPorRol, vista } =
        await cargarContextoPermisos(req, res, usuarioId, deps);

      const cubrePermisos = (lista: string[]) =>
        nombres.every((nombre) => lista.includes(nombre));
      const cubreRol = (rolNombre: string) =>
        !roles || roles.includes(rolNombre);

      const idsQueCubren = [...permisosPorRol.entries()]
        .filter(([, lista]) => cubrePermisos(lista))
        .map(([idRol]) => idRol);

      if (vista) {
        const permisosDelRol = permisosPorRol.get(vista.idRol) ?? [];
        // El service necesita el conjunto completo del rol activo (no solo los
        // nombres exigidos en la ruta) para el alcance de fila: `X.ver` es el
        // ambito propio y `X.ver_todos` el amplio.
        res.locals.permisos = permisosDelRol;
        if (cubrePermisos(permisosDelRol) && cubreRol(vista.rolNombre)) {
          next();
          return;
        }
        const sugerencias = asignaciones
          .filter(
            (a) =>
              idsQueCubren.includes(a.idRol) &&
              a.idRol !== vista.idRol &&
              cubreRol(a.rolNombre),
          )
          .map((a) => idVistaServer(a.idRol, a.idHospital));
        if (sugerencias.length > 0) {
          next(rolNoSeleccionado(sugerencias));
          return;
        }
        // El permiso puede estar presente pero la vista no habilitada para el
        // rol activo (permiso compartido con otra funcion). No se revela el
        // permiso faltante: es una restriccion de vista.
        if (!cubrePermisos(permisosDelRol)) {
          next(permisoInsuficiente(nombres, permisosDelRol));
          return;
        }
        next(forbidden());
        return;
      }

      // Sin vista activa resoluble: si algun rol asignado cubre los permisos y
      // la restriccion de rol es un "rol no seleccionado" con sugerencias; si
      // no, permiso insuficiente.
      const sugerencias = asignaciones
        .filter(
          (a) => idsQueCubren.includes(a.idRol) && cubreRol(a.rolNombre),
        )
        .map((a) => idVistaServer(a.idRol, a.idHospital));
      if (sugerencias.length > 0) {
        next(rolNoSeleccionado(sugerencias));
        return;
      }
      next(permisoInsuficiente(nombres, []));
    };
  };
}

/**
 * Variante para escrituras de estado: el permiso depende del estado destino,
 * que viaja en el body ya validado (`res.locals.body`, corre despues de
 * `validateBody`). Un estado sin mapa se rechaza: no existe transicion, y en
 * una cadena de autorizacion lo conservador es negar.
 */
export function createRequirePermisoPorEstado(
  requirePermiso: RequirePermiso,
  mapa: Record<string, string>,
): RequestHandler {
  return (req, res, next) => {
    const body = res.locals.body as { estado?: unknown } | undefined;
    const estado = typeof body?.estado === 'string' ? body.estado : undefined;
    const permiso = estado ? mapa[estado] : undefined;
    if (!permiso) {
      next(forbidden());
      return;
    }
    return requirePermiso([permiso])(req, res, next);
  };
}
