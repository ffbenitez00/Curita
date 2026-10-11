import { Router, type RequestHandler } from 'express';

import {
  createRequirePermisoPorEstado,
  type RequirePermiso,
} from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createLoteController } from './lote.controller.js';
import {
  crearLoteBodySchema,
  crearRecetaBodySchema,
  dispensarRecetaBodySchema,
  estadoLoteQuerySchema,
  listarLotesQuerySchema,
  listarRecetasQuerySchema,
  loteIdParamsSchema,
  recetaIdParamsSchema,
  registrarEstadoLoteBodySchema,
  registrarEstadoRecetaBodySchema,
  stockLotesQuerySchema,
} from './lote.schemas.js';
import type { LoteService } from './lote.service.js';

/**
 * Permiso que exige cada estado destino del lote:
 *
 * - `disponible`: ingreso/reposicion al deposito (`lotes.recibir`).
 * - `vencido`, `defectuoso`, `descartado`: baja (`lotes.dar_de_baja`).
 */
const PERMISO_POR_ESTADO_LOTE: Record<string, string> = {
  disponible: 'lotes.recibir',
  vencido: 'lotes.dar_de_baja',
  defectuoso: 'lotes.dar_de_baja',
  descartado: 'lotes.dar_de_baja',
};

export function createLoteRouter(
  service: LoteService,
  authenticate: RequestHandler,
  /** Acota la operacion al hospital indicado en query o body. */
  requireHospital: RequestHandler,
  /** Exige un rol de administracion del hospital (alta de stock). */
  requireAdmin: RequestHandler,
  /** Exige el rol de medico: solo un medico prescribe. */
  requireMedico: RequestHandler,
  /** Exige un rol que puede realizar operaciones de farmacia (retiros, cambios de estado, dispensación). */
  requireOperacionFarmacia: RequestHandler,
  requirePermiso: RequirePermiso,
  /**
   * Alcance de una receta puntual (`GET /recetas/:id`): sin `hospitalId` en
   * URL, el hospital activo sale de la asignacion del actor y el service valida
   * el alcance (hospital + fila).
   */
  requireReceta: RequestHandler,
): Router {
  const controller = createLoteController(service);
  const router = Router();
  const requirePermisoEstadoLote = createRequirePermisoPorEstado(
    requirePermiso,
    PERMISO_POR_ESTADO_LOTE,
  );

  // El orden importa: la validacion va antes de la autorizacion para que un
  // query o body mal formado devuelva 400 y no 403. Los middlewares de hospital
  // leen el campo ya validado, y por eso `validateBody` precede a
  // `requireHospital`. El permiso va despues del rol: el area la define el rol,
  // la operacion concreta el permiso.
  router.get(
    '/lotes',
    authenticate,
    validateQuery(listarLotesQuerySchema),
    requireHospital,
    requirePermiso(['lotes.ver']),
    controller.listar,
  );
  // Stock dispensable de un fármaco: el front lo usa al dispensar contra una
  // receta para elegir el lote. Va antes de las rutas `/lotes/:id/...` para que
  // `stock` no compita con un `:id`.
  router.get(
    '/lotes/stock',
    authenticate,
    validateQuery(stockLotesQuerySchema),
    requireHospital,
    requirePermiso(['lotes.ver']),
    controller.listarStock,
  );
  // La ruta exige el ambito propio (`recetas.ver`); quien solo tiene
  // `recetas.ver_todos` tambien lo trae: los roles de ambito amplio reciben
  // ambos (convencion del catalogo). El filtrado por alcance es del service.
  router.get(
    '/recetas',
    authenticate,
    validateQuery(listarRecetasQuerySchema),
    requireHospital,
    requirePermiso(['recetas.ver']),
    controller.listarRecetas,
  );
  router.get(
    '/lotes/:id/estado',
    authenticate,
    validateParams(loteIdParamsSchema),
    validateQuery(estadoLoteQuerySchema),
    requireHospital,
    requirePermiso(['lotes.ver']),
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
    requirePermiso(['lotes.recibir']),
    controller.crear,
  );

  router.post(
    '/lotes/:id/estados',
    authenticate,
    validateParams(loteIdParamsSchema),
    validateBody(registrarEstadoLoteBodySchema),
    requireHospital,
    requireOperacionFarmacia,
    requirePermisoEstadoLote,
    controller.registrarEstadoLote,
  );
  // Eliminado: la única salida de stock es la dispensación por receta.

  // `receta.id_persona` referencia `medico.id_persona`, asi que la prescripcion
  // solo puede salir de un medico. El alcance de hospital ya lo verifico
  // `requireHospital`.
  router.post(
    '/recetas',
    authenticate,
    validateBody(crearRecetaBodySchema),
    requireHospital,
    requireMedico,
    requirePermiso(['recetas.emitir']),
    controller.crearReceta,
  );
  // Dispensacion (o vencimiento) de la receta: el unico permiso de escritura
  // sobre recetas en el catalogo.
  router.post(
    '/recetas/:id/estados',
    authenticate,
    validateParams(recetaIdParamsSchema),
    validateBody(registrarEstadoRecetaBodySchema),
    requireHospital,
    requireOperacionFarmacia,
    requirePermiso(['recetas.dispensar']),
    controller.registrarEstadoReceta,
  );
  // Dispensación por receta: exige el permiso de receta. La operación de
  // farmacia (`requireOperacionFarmacia`) la realiza el farmacéutico.
  router.post(
    '/recetas/:id/dispensaciones',
    authenticate,
    validateParams(recetaIdParamsSchema),
    validateBody(dispensarRecetaBodySchema),
    requireHospital,
    requireOperacionFarmacia,
    requirePermiso(['recetas.dispensar']),
    controller.dispensarReceta,
  );

  // Detalle para imprimir de una receta puntual. `requireHospital` no sirve
  // aca: exige un `hospitalId` en query/body y la URL no lo lleva. El hospital
  // activo sale de la asignacion del actor (`requireReceta`) y el service
  // acota el alcance con `exigirHospital` + fila (`ver` propio vs `ver_todos`).
  router.get(
    '/recetas/:id',
    authenticate,
    validateParams(recetaIdParamsSchema),
    requireReceta,
    requirePermiso(['recetas.ver']),
    controller.obtenerRecetaDetalle,
  );

  return router;
}
