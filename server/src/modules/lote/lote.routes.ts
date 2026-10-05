import { Router, type RequestHandler } from 'express';

import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createLoteController } from './lote.controller.js';
import {
  crearLoteBodySchema,
  crearRecetaBodySchema,
  estadoLoteQuerySchema,
  listarLotesQuerySchema,
  listarRecetasQuerySchema,
  loteIdParamsSchema,
  recetaIdParamsSchema,
  registrarEstadoLoteBodySchema,
  registrarEstadoRecetaBodySchema,
  registrarRetiroBodySchema,
} from './lote.schemas.js';
import type { LoteService } from './lote.service.js';

export function createLoteRouter(
  service: LoteService,
  authenticate: RequestHandler,
  /** Acota la operacion al hospital indicado en query o body. */
  requireHospital: RequestHandler,
  /** Exige un rol de administracion del hospital (alta de stock). */
  requireAdmin: RequestHandler,
  /** Exige el rol de medico: solo un medico prescribe. */
  requireMedico: RequestHandler,
  /** Exige un rol que puede despachar o cambiar estados de stock. */
  requireDespacho: RequestHandler,
): Router {
  const controller = createLoteController(service);
  const router = Router();

  // El orden importa: la validacion va antes de la autorizacion para que un
  // query o body mal formado devuelva 400 y no 403. Los middlewares de hospital
  // leen el campo ya validado, y por eso `validateBody` precede a
  // `requireHospital`.
  router.get(
    '/lotes',
    authenticate,
    validateQuery(listarLotesQuerySchema),
    requireHospital,
    controller.listar,
  );
  router.get(
    '/recetas',
    authenticate,
    validateQuery(listarRecetasQuerySchema),
    requireHospital,
    controller.listarRecetas,
  );
  router.get(
    '/lotes/:id/estado',
    authenticate,
    validateParams(loteIdParamsSchema),
    validateQuery(estadoLoteQuerySchema),
    requireHospital,
    controller.obtenerEstadoLote,
  );

  // Dar de alta stock es administracion de la farmacia del hospital: mismo
  // criterio que con los consultorios en Task 10.
  router.post(
    '/lotes',
    authenticate,
    validateBody(crearLoteBodySchema),
    requireHospital,
    requireAdmin,
    controller.crear,
  );

  router.post(
    '/lotes/:id/estados',
    authenticate,
    validateParams(loteIdParamsSchema),
    validateBody(registrarEstadoLoteBodySchema),
    requireHospital,
    requireDespacho,
    controller.registrarEstadoLote,
  );
  router.post(
    '/lotes/:id/retiros',
    authenticate,
    validateParams(loteIdParamsSchema),
    validateBody(registrarRetiroBodySchema),
    requireHospital,
    requireDespacho,
    controller.registrarRetiro,
  );

  // `receta.id_persona` referencia `medico.id_persona`, asi que la prescripcion
  // solo puede salir de un medico. El alcance de hospital ya lo verifico
  // `requireHospital`.
  router.post(
    '/recetas',
    authenticate,
    validateBody(crearRecetaBodySchema),
    requireHospital,
    requireMedico,
    controller.crearReceta,
  );
  router.post(
    '/recetas/:id/estados',
    authenticate,
    validateParams(recetaIdParamsSchema),
    validateBody(registrarEstadoRecetaBodySchema),
    requireHospital,
    requireDespacho,
    controller.registrarEstadoReceta,
  );

  return router;
}
