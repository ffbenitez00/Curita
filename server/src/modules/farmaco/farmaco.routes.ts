import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createFarmacoController } from './farmaco.controller.js';
import {
  actualizarExcipienteBodySchema,
  actualizarFarmacoBodySchema,
  actualizarPrincipioActivoBodySchema,
  buscarFarmacoQuerySchema,
  crearExcipienteBodySchema,
  crearFarmacoBodySchema,
  crearPrincipioActivoBodySchema,
  excipienteIdParamsSchema,
  farmacoIdParamsSchema,
  principioActivoIdParamsSchema,
} from './farmaco.schemas.js';
import type { FarmacoService } from './farmaco.service.js';

export function createFarmacoRouter(
  service: FarmacoService,
  authenticate: RequestHandler,
  /** Alta de farmacos y de su catalogo: administracion de farmacia. */
  requireAdmin: RequestHandler,
  /** Edicion y baja del catalogo: solo SUPER_ADMIN global. */
  requireAdminGlobal: RequestHandler,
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
  // `validateBody` va antes que el gate: un body invalido devuelve 400 y no
  // 403, que es lo que pide el plan.
  router.post(
    '/farmacos',
    authenticate,
    validateBody(crearFarmacoBodySchema),
    requireAdmin,
    requirePermiso(['farmacos.gestionar']),
    controller.crear,
  );

  // Editar y dar de baja: administracion global del catalogo.
  router.patch(
    '/farmacos/:id',
    authenticate,
    validateParams(farmacoIdParamsSchema),
    validateBody(actualizarFarmacoBodySchema),
    requireAdminGlobal,
    requirePermiso(['farmacos.gestionar']),
    controller.actualizar,
  );
  router.delete(
    '/farmacos/:id',
    authenticate,
    validateParams(farmacoIdParamsSchema),
    requireAdminGlobal,
    requirePermiso(['farmacos.gestionar']),
    controller.darDeBaja,
  );

  // Alta inline de principios activos y excipientes desde el modal de farmaco.
  router.post(
    '/principios-activos',
    authenticate,
    validateBody(crearPrincipioActivoBodySchema),
    requireAdmin,
    requirePermiso(['farmacos.gestionar']),
    controller.crearPrincipioActivo,
  );
  router.patch(
    '/principios-activos/:id',
    authenticate,
    validateParams(principioActivoIdParamsSchema),
    validateBody(actualizarPrincipioActivoBodySchema),
    requireAdminGlobal,
    requirePermiso(['farmacos.gestionar']),
    controller.actualizarPrincipioActivo,
  );
  router.delete(
    '/principios-activos/:id',
    authenticate,
    validateParams(principioActivoIdParamsSchema),
    requireAdminGlobal,
    requirePermiso(['farmacos.gestionar']),
    controller.darDeBajaPrincipioActivo,
  );

  router.post(
    '/excipientes',
    authenticate,
    validateBody(crearExcipienteBodySchema),
    requireAdmin,
    requirePermiso(['farmacos.gestionar']),
    controller.crearExcipiente,
  );
  router.patch(
    '/excipientes/:id',
    authenticate,
    validateParams(excipienteIdParamsSchema),
    validateBody(actualizarExcipienteBodySchema),
    requireAdminGlobal,
    requirePermiso(['farmacos.gestionar']),
    controller.actualizarExcipiente,
  );
  router.delete(
    '/excipientes/:id',
    authenticate,
    validateParams(excipienteIdParamsSchema),
    requireAdminGlobal,
    requirePermiso(['farmacos.gestionar']),
    controller.darDeBajaExcipiente,
  );

  return router;
}
