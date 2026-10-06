import { Router, type RequestHandler } from 'express';

import { validateBody, validateParams } from '../../middleware/validate.js';
import { createPermisoController } from './permiso.controller.js';
import {
  reemplazarPermisosBodySchema,
  rolIdParamsSchema,
} from './permiso.schemas.js';
import type { PermisoService } from './permiso.service.js';

export function createPermisoRouter(
  service: PermisoService,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler,
  requireSuperAdmin: RequestHandler,
): Router {
  const controller = createPermisoController(service);
  const router = Router();

  router.get('/roles', authenticate, requireAdmin, controller.listarRoles);

  router.get(
    '/permisos',
    authenticate,
    requireAdmin,
    controller.listarPermisos,
  );

  router.put(
    '/roles/:id/permisos',
    authenticate,
    requireSuperAdmin,
    validateParams(rolIdParamsSchema),
    validateBody(reemplazarPermisosBodySchema),
    controller.reemplazarPermisos,
  );

  return router;
}
