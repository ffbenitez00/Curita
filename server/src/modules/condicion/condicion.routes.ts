import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { createCondicionController } from './condicion.controller.js';
import {
  agregarContraindicadoConBodySchema,
  agregarContraindicadoEnBodySchema,
  condicionIdParamsSchema,
  contraindicadoEnParamsSchema,
  crearCondicionBodySchema,
  editarCondicionBodySchema,
  farmacoContraindicadoParamsSchema,
  farmacoRelacionadoParamsSchema,
} from './condicion.schemas.js';
import type { CondicionService } from './condicion.service.js';

export function createCondicionRouter(
  service: CondicionService,
  authenticate: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createCondicionController(service);
  const router = Router();

  // Catalogo global: sin `requireActor` de hospital (igual que `permiso`). El
  // unico gate es `authenticate` + `createRequirePermiso`.
  //
  // El orden es auth -> permiso -> validacion: un request sin permiso no
  // llega a validar cuerpo ni params, igual que el resto de los modulos.
  router.get(
    '/condiciones',
    authenticate,
    requirePermiso(['condiciones.ver']),
    controller.listar,
  );
  router.post(
    '/condiciones',
    authenticate,
    requirePermiso(['condiciones.gestionar']),
    validateBody(crearCondicionBodySchema),
    controller.crear,
  );
  router.patch(
    '/condiciones/:id',
    authenticate,
    requirePermiso(['condiciones.gestionar']),
    validateParams(condicionIdParamsSchema),
    validateBody(editarCondicionBodySchema),
    controller.editar,
  );
  // Baja logica = `fecha_baja`; el nombre queda libre para reutilizarse.
  router.delete(
    '/condiciones/:id',
    authenticate,
    requirePermiso(['condiciones.gestionar']),
    validateParams(condicionIdParamsSchema),
    controller.darDeBaja,
  );

  // Par farmaco x condicion (`contraindicado_en`): la alta vive del lado de la
  // condicion y la baja identifica el par por el fármaco (fila activa unica
  // por par), igual que la ruta simetrica de `/farmacos`.
  router.post(
    '/condiciones/:id/contraindicados',
    authenticate,
    requirePermiso(['condiciones.gestionar']),
    validateParams(condicionIdParamsSchema),
    validateBody(agregarContraindicadoEnBodySchema),
    controller.agregarContraindicadoEn,
  );
  router.delete(
    '/condiciones/:id/contraindicados/:idContraindicado',
    authenticate,
    requirePermiso(['condiciones.gestionar']),
    validateParams(contraindicadoEnParamsSchema),
    controller.quitarContraindicadoEn,
  );

  // Par farmaco x farmaco (`contraindicado_con`): se declara aca aunque la
  // ruta cuelga de `/farmacos` porque es la misma feature de contraindicaciones
  // y los dos lados comparten permiso (`condiciones.gestionar`).
  router.post(
    '/farmacos/:id/contraindicados',
    authenticate,
    requirePermiso(['condiciones.gestionar']),
    validateParams(farmacoContraindicadoParamsSchema),
    validateBody(agregarContraindicadoConBodySchema),
    controller.agregarContraindicadoCon,
  );
  router.delete(
    '/farmacos/:id/contraindicados/:idRelacionado',
    authenticate,
    requirePermiso(['condiciones.gestionar']),
    validateParams(farmacoRelacionadoParamsSchema),
    controller.quitarContraindicadoCon,
  );

  return router;
}
