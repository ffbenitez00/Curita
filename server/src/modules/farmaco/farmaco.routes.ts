import { Router, type RequestHandler } from 'express';

import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createFarmacoController } from './farmaco.controller.js';
import {
  buscarFarmacoQuerySchema,
  crearFarmacoBodySchema,
  farmacoIdParamsSchema,
} from './farmaco.schemas.js';
import type { FarmacoService } from './farmaco.service.js';

export function createFarmacoRouter(
  service: FarmacoService,
  authenticate: RequestHandler,
  /** Dar de alta farmacos es administracion del catalogo. */
  requireAdmin: RequestHandler,
): Router {
  const controller = createFarmacoController(service);
  const router = Router();

  // El catalogo es global, no por hospital: no hay `hospitalId` que acotar, asi
  // que leer solo pide estar autenticado.
  router.get(
    '/farmacos',
    authenticate,
    validateQuery(buscarFarmacoQuerySchema),
    controller.listar,
  );
  router.get(
    '/farmacos/:id',
    authenticate,
    validateParams(farmacoIdParamsSchema),
    controller.obtener,
  );

  // `GET /condiciones` no se declara aca: ya lo expone el router de `estudio`,
  // que se monta antes. Montarlo tambien lo dejaria muerto, porque Express
  // resuelve contra el primer handler que coincide.
  //
  // `validateBody` va antes que `requireAdmin`: un body invalido devuelve 400 y
  // no 403, que es lo que pide el plan.
  router.post(
    '/farmacos',
    authenticate,
    validateBody(crearFarmacoBodySchema),
    requireAdmin,
    controller.crear,
  );

  return router;
}
