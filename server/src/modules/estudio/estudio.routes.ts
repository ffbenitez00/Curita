import { Router, type RequestHandler } from 'express';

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
): Router {
  const controller = createEstudioController(service);
  const router = Router();

  router.get(
    '/estudios',
    authenticate,
    requireActor,
    validateQuery(listarEstudiosQuerySchema),
    controller.listar,
  );
  router.post(
    '/estudios',
    authenticate,
    requireActor,
    validateBody(crearEstudioBodySchema),
    controller.crear,
  );
  router.post(
    '/estudios/:id/estados',
    authenticate,
    requireActor,
    validateParams(estudioIdParamsSchema),
    validateBody(registrarEstadoEstudioBodySchema),
    controller.registrarEstado,
  );
  router.get(
    '/estudios/:id/estado',
    authenticate,
    requireActor,
    validateParams(estudioIdParamsSchema),
    controller.obtenerEstadoActual,
  );
  // Listar condiciones es de lectura y lo necesita cualquiera que registre un
  // estudio, asi que no exige el rol de administracion.
  router.get('/condiciones', authenticate, controller.listarCondiciones);

  return router;
}
