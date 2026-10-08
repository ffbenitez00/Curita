import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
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
  requirePermiso: RequirePermiso,
): Router {
  const controller = createFarmacoController(service);
  const router = Router();

  // El catalogo es global, no por hospital: no hay `hospitalId` que acotar.
  router.get(
    '/farmacos',
    authenticate,
    requirePermiso(['farmacos.ver']),
    validateQuery(buscarFarmacoQuerySchema),
    controller.listar,
  );
  router.get(
    '/farmacos/:id',
    authenticate,
    requirePermiso(['farmacos.ver']),
    validateParams(farmacoIdParamsSchema),
    controller.obtener,
  );

  // Catalogos para armar el alta de un farmaco: principios activos y
  // excipientes disponibles. Misma lectura global que el resto del catalogo.
  router.get(
    '/principios-activos',
    authenticate,
    requirePermiso(['farmacos.ver']),
    controller.listarPrincipiosActivos,
  );
  router.get(
    '/excipientes',
    authenticate,
    requirePermiso(['farmacos.ver']),
    controller.listarExcipientes,
  );

  // `GET /condiciones` no se declara aca: ya lo expone el router de `condicion`
  // (montado antes). Montarlo tambien lo dejaria muerto, porque Express
  // resuelve contra el primer handler que coincide.
  //
  // `validateBody` va antes que `requireAdmin`: un body invalido devuelve 400 y
  // no 403, que es lo que pide el plan.
  router.post(
    '/farmacos',
    authenticate,
    validateBody(crearFarmacoBodySchema),
    requireAdmin,
    requirePermiso(['farmacos.gestionar']),
    controller.crear,
  );

  return router;
}
