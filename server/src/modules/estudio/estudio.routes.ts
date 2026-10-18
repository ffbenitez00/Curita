import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createEstudioController } from './estudio.controller.js';
import {
  crearEstudioBodySchema,
  estudioIdParamsSchema,
  listarEstudiosQuerySchema,
  registrarEstadoEstudioBodySchema,
} from './estudio.schemas.js';
import type { EstudioService } from './estudio.service.js';

export function createEstudioRouter(
  service: EstudioService,
  authenticate: RequestHandler,
  requireActor: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createEstudioController(service);
  const router = Router();

  router.get(
    '/estudios',
    authenticate,
    requireActor,
    requirePermiso(['estudios.ver']),
    validateQuery(listarEstudiosQuerySchema),
    controller.listar,
  );
  // La carga del estudio es del que lo sube (medico o el propio paciente).
  router.post(
    '/estudios',
    authenticate,
    requireActor,
    requirePermiso(['estudios.subir']),
    validateBody(crearEstudioBodySchema),
    controller.crear,
  );
  // Mover el estado (pendiente -> en_revision -> aceptado) es verificar.
  router.post(
    '/estudios/:id/estados',
    authenticate,
    requireActor,
    requirePermiso(['estudios.verificar']),
    validateParams(estudioIdParamsSchema),
    validateBody(registrarEstadoEstudioBodySchema),
    controller.registrarEstado,
  );
  router.get(
    '/estudios/:id/estado',
    authenticate,
    requireActor,
    requirePermiso(['estudios.ver']),
    validateParams(estudioIdParamsSchema),
    controller.obtenerEstadoActual,
  );

  return router;
}
