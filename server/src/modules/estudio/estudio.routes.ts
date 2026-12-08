import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import { uploadEstudios } from '../../middleware/upload.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createEstudioController } from './estudio.controller.js';
import {
  actualizarEstudioBodySchema,
  crearEstudioBodySchema,
  estudioAdjuntoParamsSchema,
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
  // Catalogo para el formulario del paciente. Va antes de `/:id`.
  router.get(
    '/estudios/condiciones',
    authenticate,
    requireActor,
    requirePermiso(['estudios.ver']),
    controller.listarCondiciones,
  );
  // La carga del estudio es del que lo sube (medico o el propio paciente).
  router.post(
    '/estudios',
    authenticate,
    requireActor,
    requirePermiso(['estudios.subir']),
    uploadEstudios,
    validateBody(crearEstudioBodySchema),
    controller.crear,
  );
  router.get(
    '/estudios/:id/adjuntos/:idAdjunto',
    authenticate,
    requireActor,
    requirePermiso(['estudios.ver']),
    validateParams(estudioAdjuntoParamsSchema),
    controller.descargarAdjunto,
  );
  router.get(
    '/estudios/:id',
    authenticate,
    requireActor,
    requirePermiso(['estudios.ver']),
    validateParams(estudioIdParamsSchema),
    controller.obtener,
  );
  router.patch(
    '/estudios/:id',
    authenticate,
    requireActor,
    requirePermiso(['estudios.subir']),
    uploadEstudios,
    validateParams(estudioIdParamsSchema),
    validateBody(actualizarEstudioBodySchema),
    controller.actualizar,
  );
  router.delete(
    '/estudios/:id',
    authenticate,
    requireActor,
    requirePermiso(['estudios.subir']),
    validateParams(estudioIdParamsSchema),
    controller.eliminar,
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
