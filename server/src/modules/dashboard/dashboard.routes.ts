import { Router, type RequestHandler } from 'express';

import { createDashboardController } from './dashboard.controller.js';
import type { DashboardService } from './dashboard.service.js';

export function createDashboardRouter(
  service: DashboardService,
  authenticate: RequestHandler,
  requireRole: RequestHandler,
): Router {
  const controller = createDashboardController(service);
  const router = Router();

  router.get('/resumen', authenticate, requireRole, controller.resumen);

  return router;
}
