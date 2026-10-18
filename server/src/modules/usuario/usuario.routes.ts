import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createUsuarioController } from './usuario.controller.js';
import {
  agregarRolBodySchema,
  actualizarUsuarioBodySchema,
  crearUsuarioBodySchema,
  listarUsuariosQuerySchema,
  usuarioIdParamsSchema,
  usuarioRolParamsSchema,
} from './usuario.schemas.js';
import type { UsuarioService } from './usuario.service.js';

export function createUsuarioRouter(
  service: UsuarioService,
  authenticate: RequestHandler,
  requireActor: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createUsuarioController(service);
  const router = Router();

  // El rol del actor y el alcance del hospital siguen mandando
  // (`requireActor`); el permiso decide que operacion concreta puede hacer.
  router.get(
    '/usuarios',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.ver']),
    validateQuery(listarUsuariosQuerySchema),
    controller.listar,
  );

  router.get(
    '/usuarios/:id',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.ver']),
    validateParams(usuarioIdParamsSchema),
    controller.obtener,
  );

  router.post(
    '/usuarios',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.crear']),
    validateBody(crearUsuarioBodySchema),
    controller.crear,
  );

  router.patch(
    '/usuarios/:id',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.editar']),
    validateParams(usuarioIdParamsSchema),
    validateBody(actualizarUsuarioBodySchema),
    controller.actualizar,
  );

  router.post(
    '/usuarios/:id/roles',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.gestionar_roles']),
    validateParams(usuarioIdParamsSchema),
    validateBody(agregarRolBodySchema),
    controller.agregarRol,
  );

  router.delete(
    '/usuarios/:id/roles/:idRol',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.gestionar_roles']),
    validateParams(usuarioRolParamsSchema),
    controller.quitarRol,
  );

  router.post(
    '/usuarios/:id/baja',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.dar_de_baja']),
    validateParams(usuarioIdParamsSchema),
    controller.darDeBaja,
  );

  router.post(
    '/usuarios/:id/reactivar',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.dar_de_baja']),
    validateParams(usuarioIdParamsSchema),
    controller.reactivar,
  );

  return router;
}
