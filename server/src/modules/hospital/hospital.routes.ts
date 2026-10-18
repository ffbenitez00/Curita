import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import { uploadLogo } from '../../middleware/upload.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createHospitalController } from './hospital.controller.js';
import {
  actualizarConfiguracionBodySchema,
  actualizarHospitalBodySchema,
  crearHospitalBodySchema,
  hospitalIdParamsSchema,
  listarHospitalesQuerySchema,
} from './hospital.schemas.js';
import type { HospitalService } from './hospital.service.js';

export function createHospitalRouter(
  service: HospitalService,
  authenticate: RequestHandler,
  requireSuperAdmin: RequestHandler,
  /**
   * Alcance de la configuracion de un hospital puntual (`:id`): HOSPITAL_ADMIN
   * opera solo sobre su hospital asignado y SUPER_ADMIN global sobre cualquiera
   * (`permitirAlcanceGlobal`). El permiso `hospitales.configurar` decide el
   * resto.
   */
  requireActorHospital: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createHospitalController(service);
  const router = Router();

  router.get(
    '/hospitales',
    authenticate,
    requireSuperAdmin,
    requirePermiso(['hospitales.ver']),
    validateQuery(listarHospitalesQuerySchema),
    controller.listar,
  );

  // Alta y edicion de hospitales: solo SUPER_ADMIN global. El body se valida
  // antes del rol para que un body invalido devuelva 400 y no 403 (mismo orden
  // documentado en `farmaco.routes`).
  router.post(
    '/hospitales',
    authenticate,
    validateBody(crearHospitalBodySchema),
    requireSuperAdmin,
    requirePermiso(['hospitales.crear']),
    controller.crear,
  );
  router.patch(
    '/hospitales/:id',
    authenticate,
    validateParams(hospitalIdParamsSchema),
    validateBody(actualizarHospitalBodySchema),
    requireSuperAdmin,
    requirePermiso(['hospitales.editar']),
    controller.actualizar,
  );

  // Baja logica de un hospital: solo SUPER_ADMIN global. Los registros
  // asociados (turnos, recetas, usuarios) conservan su FK; el hospital deja de
  // aparecer en listados, selectores y sesiones de sus usuarios.
  router.delete(
    '/hospitales/:id',
    authenticate,
    validateParams(hospitalIdParamsSchema),
    requireSuperAdmin,
    requirePermiso(['hospitales.baja']),
    controller.darDeBaja,
  );

  // Alta logica (reactivacion): mismo alcance y permiso que la baja, igual que
  // `usuarios.reactivar` bajo `usuarios.dar_de_baja`. Al reactivar, el hospital
  // vuelve a los listados, selectores y sesiones de sus usuarios; el logo por
  // `{id}.png` sigue sirviendose sin cambios.
  router.post(
    '/hospitales/:id/reactivar',
    authenticate,
    validateParams(hospitalIdParamsSchema),
    requireSuperAdmin,
    requirePermiso(['hospitales.baja']),
    controller.reactivar,
  );

  // La configuracion del hospital no es un listado: leer el valor actual y
  // guardar comparten el mismo alcance (el hospital propio del HOSPITAL_ADMIN
  // o cualquiera para SUPER_ADMIN global) y el mismo permiso.
  router.get(
    '/hospitales/:id/configuracion',
    authenticate,
    requireActorHospital,
    requirePermiso(['hospitales.configurar']),
    validateParams(hospitalIdParamsSchema),
    controller.obtenerConfiguracion,
  );
  router.patch(
    '/hospitales/:id/configuracion',
    authenticate,
    requireActorHospital,
    requirePermiso(['hospitales.configurar']),
    validateParams(hospitalIdParamsSchema),
    validateBody(actualizarConfiguracionBodySchema),
    controller.actualizarConfiguracion,
  );

  // Logo institucional (`{id}.png`): mismo alcance y permiso que la
  // configuracion (HOSPITAL_ADMIN del propio hospital y SUPER_ADMIN global).
  // El permiso se valida antes de multer para no parsear el multipart de un
  // pedido no autorizado.
  router.post(
    '/hospitales/:id/logo',
    authenticate,
    validateParams(hospitalIdParamsSchema),
    requireActorHospital,
    requirePermiso(['hospitales.configurar']),
    uploadLogo,
    controller.guardarLogo,
  );
  router.delete(
    '/hospitales/:id/logo',
    authenticate,
    validateParams(hospitalIdParamsSchema),
    requireActorHospital,
    requirePermiso(['hospitales.configurar']),
    controller.eliminarLogo,
  );

  return router;
}
