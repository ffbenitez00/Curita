import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import { createAuditoriaController } from './auditoria.controller.js';
import {
  auditoriaIdParamsSchema,
  listarAuditoriaQuerySchema,
} from './auditoria.schemas.js';
import type { AuditoriaService } from './auditoria.service.js';

export function createAuditoriaRouter(
  service: AuditoriaService,
  authenticate: RequestHandler,
  requireActor: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createAuditoriaController(service);
  const router = Router();

  router.get(
    '/auditoria',
    authenticate,
    requireActor,
    requirePermiso(['auditoria.ver']),
    validateQuery(listarAuditoriaQuerySchema),
    controller.listar,
  );
  router.get(
    '/auditoria/:id',
    authenticate,
    requireActor,
    requirePermiso(['auditoria.ver']),
    validateParams(auditoriaIdParamsSchema),
    controller.obtener,
  );

  return router;
}
