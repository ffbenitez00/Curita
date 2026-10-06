import { Router, type RequestHandler } from 'express';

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
): Router {
  const controller = createTurnoController(service);
  const router = Router();

  // El orden importa: la validacion va antes de la autorizacion para que un
  // query mal formado devuelva 400 y no 403. Los middlewares de hospital leen
  // el campo ya validado, y por eso `validateBody` precede a `requireHospital`.
  router.get(
    '/turnos',
    authenticate,
    validateQuery(listarTurnosQuerySchema),
    requireHospital,
    controller.listar,
  );
  router.post(
    '/turnos',
    authenticate,
    validateBody(crearTurnoBodySchema),
    requireHospital,
    controller.crear,
  );
  router.post(
    '/turnos/:id/estados',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(registrarEstadoTurnoBodySchema),
    requireEstado,
    controller.registrarEstado,
  );
  router.post(
    '/turnos/:id/visitas',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(registrarVisitaBodySchema),
    requireVisita,
    controller.registrarVisita,
  );
  router.get(
    '/consultorios',
    authenticate,
    validateQuery(consultoriosQuerySchema),
    requireHospital,
    controller.listarConsultorios,
  );
  router.post(
    '/consultorios',
    authenticate,
    validateBody(crearConsultorioBodySchema),
    requireHospital,
    // Crear consultorios es administracion del hospital: el alcance ya lo
    // verifico `requireHospital`, esto exige el rol.
    requireAdmin,
    controller.crearConsultorio,
  );

  return router;
}
