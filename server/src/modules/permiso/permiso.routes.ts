import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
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
  requirePermiso: RequirePermiso,
): Router {
  const controller = createPermisoController(service);
  const router = Router();

  router.get(
    '/roles',
    authenticate,
    requireAdmin,
    requirePermiso(['roles.ver']),
    controller.listarRoles,
  );

  router.get(
    '/permisos',
    authenticate,
    requireAdmin,
    requirePermiso(['roles.ver']),
    controller.listarPermisos,
  );

  // Ademas del rol (SUPER_ADMIN global), el permiso especifico de tocar la
  // matriz: es el unico que otorga `roles.gestionar_permisos`.
  router.put(
    '/roles/:id/permisos',
    authenticate,
    requireSuperAdmin,
    requirePermiso(['roles.gestionar_permisos']),
    validateParams(rolIdParamsSchema),
    validateBody(reemplazarPermisosBodySchema),
    controller.reemplazarPermisos,
  );

  return router;
}
