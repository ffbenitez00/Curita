import { Router, type RequestHandler } from 'express';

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
): Router {
  const controller = createUsuarioController(service);
  const router = Router();

  router.get(
    '/usuarios',
    authenticate,
    requireActor,
    validateQuery(listarUsuariosQuerySchema),
    controller.listar,
  );

  router.get(
    '/usuarios/:id',
    authenticate,
    requireActor,
    validateParams(usuarioIdParamsSchema),
    controller.obtener,
  );

  router.post(
    '/usuarios',
    authenticate,
    requireActor,
    validateBody(crearUsuarioBodySchema),
    controller.crear,
  );

  router.patch(
    '/usuarios/:id',
    authenticate,
    requireActor,
    validateParams(usuarioIdParamsSchema),
    validateBody(actualizarUsuarioBodySchema),
    controller.actualizar,
  );

  router.post(
    '/usuarios/:id/roles',
    authenticate,
    requireActor,
    validateParams(usuarioIdParamsSchema),
    validateBody(agregarRolBodySchema),
    controller.agregarRol,
  );

  router.delete(
    '/usuarios/:id/roles/:idRol',
    authenticate,
    requireActor,
    validateParams(usuarioRolParamsSchema),
    controller.quitarRol,
  );

  router.post(
    '/usuarios/:id/baja',
    authenticate,
    requireActor,
    validateParams(usuarioIdParamsSchema),
    controller.darDeBaja,
  );

  router.post(
    '/usuarios/:id/reactivar',
    authenticate,
    requireActor,
    validateParams(usuarioIdParamsSchema),
    controller.reactivar,
  );

  return router;
}