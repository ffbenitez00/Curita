import { Router, type RequestHandler } from 'express';

import {
  validateQuery,
} from '../../middleware/validate.js';
import { createHospitalController } from './hospital.controller.js';
import { listarHospitalesQuerySchema } from './hospital.schemas.js';
import type { HospitalService } from './hospital.service.js';

export function createHospitalRouter(
  service: HospitalService,
  authenticate: RequestHandler,
  requireSuperAdmin: RequestHandler,
): Router {
  const controller = createHospitalController(service);
  const router = Router();

  router.get(
    '/hospitales',
    authenticate,
    requireSuperAdmin,
    validateQuery(listarHospitalesQuerySchema),
    controller.listar,
  );

  return router;
}