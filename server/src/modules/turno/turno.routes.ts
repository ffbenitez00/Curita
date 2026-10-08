import { Router, type RequestHandler } from 'express';

import {
  createRequirePermisoPorEstado,
  type RequirePermiso,
} from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createTurnoController } from './turno.controller.js';
import {
  crearConsultorioBodySchema,
  crearTurnoBodySchema,
  consultoriosQuerySchema,
  listarTurnosQuerySchema,
  registrarEstadoTurnoBodySchema,
  registrarVisitaBodySchema,
  turnoIdParamsSchema,
} from './turno.schemas.js';
import type { TurnoService } from './turno.service.js';

/**
 * Permiso que exige cada estado destino del turno:
 *
 * - `en_espera`: el paciente llego a recepcion y espera (`turnos.recepcionar`).
 * - `cancelado`: cancelacion (`turnos.cancelar`).
 * - El resto de la maquina de estados es ejecutar la atencion
 *   (`turnos.atender`): avanzar a `en_atencion`, finalizar o devolver.
 */
const PERMISO_POR_ESTADO_TURNO: Record<string, string> = {
  en_espera: 'turnos.recepcionar',
  cancelado: 'turnos.cancelar',
  disponible: 'turnos.atender',
  solicitado: 'turnos.atender',
  en_atencion: 'turnos.atender',
  atendido: 'turnos.atender',
};

export function createTurnoRouter(
  service: TurnoService,
  authenticate: RequestHandler,
  /** Middleware que acota la operacion al hospital indicado en query o body. */
  requireHospital: RequestHandler,
  /** Middleware que exige un rol de administracion del hospital. */
  requireAdmin: RequestHandler,
  /** Middleware que exige un rol que puede mover el turno de estado. */
  requireEstado: RequestHandler,
  /** Middleware que exige un rol que puede registrar la visita clinica. */
  requireVisita: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createTurnoController(service);
  const router = Router();
  const requirePermisoEstado = createRequirePermisoPorEstado(
    requirePermiso,
    PERMISO_POR_ESTADO_TURNO,
  );

  // El orden importa: la validacion va antes de la autorizacion para que un
  // query mal formado devuelva 400 y no 403. Los middlewares de hospital leen
  // el campo ya validado, y por eso `validateBody` precede a `requireHospital`.
  // El permiso va despues del rol: el area la define el rol, la operacion
  // concreta el permiso, y ambos tienen que pasar.
  router.get(
    '/turnos',
    authenticate,
    validateQuery(listarTurnosQuerySchema),
    requireHospital,
    requirePermiso(['turnos.ver']),
    controller.listar,
  );
  // Programar un turno nuevo (cargar medico, franja y consultorio).
  router.post(
    '/turnos',
    authenticate,
    validateBody(crearTurnoBodySchema),
    requireHospital,
    requirePermiso(['turnos.programar']),
    controller.crear,
  );
  // `requirePermisoEstado` lee el estado destino del body ya validado, asi que
  // va despues de `validateBody` y despues del gate de rol.
  router.post(
    '/turnos/:id/estados',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(registrarEstadoTurnoBodySchema),
    requireEstado,
    requirePermisoEstado,
    controller.registrarEstado,
  );
  router.post(
    '/turnos/:id/visitas',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(registrarVisitaBodySchema),
    requireVisita,
    requirePermiso(['turnos.atender']),
    controller.registrarVisita,
  );
  router.get(
    '/consultorios',
    authenticate,
    validateQuery(consultoriosQuerySchema),
    requireHospital,
    requirePermiso(['turnos.ver']),
    controller.listarConsultorios,
  );
  router.post(
    '/consultorios',
    authenticate,
    validateBody(crearConsultorioBodySchema),
    requireHospital,
    // Crear consultorios es administracion del hospital: el alcance ya lo
    // verifico `requireHospital`, esto exige el rol. No tiene permiso propio
    // en el catalogo; `turnos.gestionar` seria el candidato si hace falta.
    requireAdmin,
    controller.crearConsultorio,
  );

  return router;
}
