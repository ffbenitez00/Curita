import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import { createHistorialController } from './historial.controller.js';
import {
  historialParamsSchema,
  historialQuerySchema,
} from './historial.schemas.js';
import type { HistorialService } from './historial.service.js';

export function createHistorialRouter(
  service: HistorialService,
  authenticate: RequestHandler,
  /** Middleware de staff: resuelve el hospital activo desde el query. */
  requireHospital: RequestHandler,
  /** Middleware del paciente: sin hospital, solo su propia ficha. */
  requirePropio: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createHistorialController(service);
  const router = Router();

  // Portal del paciente: su propio historial, sin hospital ni recepcion.
  router.get(
    '/historial/mio',
    authenticate,
    requirePropio,
    requirePermiso(['historial.propio']),
    controller.obtenerPropio,
  );

  // El historial clinico del staff se entrega solo tras la recepcion para los
  // roles asistenciales; los administradores no pasan por ese gate (lo resuelve
  // el service). El permiso lo exige la ruta.
  router.get(
    '/pacientes/:idPersona/historial',
    authenticate,
    validateParams(historialParamsSchema),
    validateQuery(historialQuerySchema),
    requireHospital,
    requirePermiso(['historial.ver']),
    controller.obtener,
  );

  return router;
}
