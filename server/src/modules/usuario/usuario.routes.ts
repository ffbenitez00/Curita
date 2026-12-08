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
  disponibilidadUsuarioQuerySchema,
  listarUsuariosQuerySchema,
  resetPasswordUsuarioBodySchema,
  usuarioIdParamsSchema,
  usuarioRolParamsSchema,
} from './usuario.schemas.js';
import type { UsuarioService } from './usuario.service.js';

export function createUsuarioRouter(
  service: UsuarioService,
  authenticate: RequestHandler,
  requireActor: RequestHandler,
  requireSuperAdminGlobal: RequestHandler,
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

  // DNI-primero: se declara antes de `/usuarios/:id` para que "disponibilidad"
  // no se interprete como un id.
  router.get(
    '/usuarios/disponibilidad',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.ver']),
    validateQuery(disponibilidadUsuarioQuerySchema),
    controller.disponibilidad,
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

  // Reset del admin: define una contrasena temporal y obliga a cambiarla en el
  // primer ingreso. Es una edicion del usuario, no un cambio propio.
  router.post(
    '/usuarios/:id/reset-password',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.editar']),
    validateParams(usuarioIdParamsSchema),
    validateBody(resetPasswordUsuarioBodySchema),
    controller.resetearPassword,
  );

  router.delete(
    '/usuarios/:id/roles/:idAsignacion',
    authenticate,
    requireActor,
    requirePermiso(['usuarios.gestionar_roles']),
    validateParams(usuarioRolParamsSchema),
    controller.quitarRol,
  );

  // Habilitar/deshabilitar una cuenta es global: el HOSPITAL_ADMIN no puede
  // hacerlo aunque tenga el permiso por un cambio de datos en la matriz.
  router.post(
    '/usuarios/:id/baja',
    authenticate,
    requireActor,
    requireSuperAdminGlobal,
    requirePermiso(['usuarios.dar_de_baja']),
    validateParams(usuarioIdParamsSchema),
    controller.darDeBaja,
  );

  router.post(
    '/usuarios/:id/reactivar',
    authenticate,
    requireActor,
    requireSuperAdminGlobal,
    requirePermiso(['usuarios.dar_de_baja']),
    validateParams(usuarioIdParamsSchema),
    controller.reactivar,
  );

  return router;
}
