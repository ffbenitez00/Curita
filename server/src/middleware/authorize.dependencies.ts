import { db } from '../db.js';
import { createPermisoRepository } from '../modules/permiso/permiso.repository.js';
import { createUsuarioRolRepository } from '../modules/usuario/usuarioRol.repository.js';
import {
  createRequirePermiso,
  createRequirePermisosActivos,
  type RequirePermiso,
} from './authorize.js';

/**
 * Instancia de autorizacion por permiso que usan todas las rutas. Compone los
 * permisos del rol de la vista activa (`X-Rol-Activo`) por request, igual que
 * `/auth/me`: sin cache entre requests. Los permisos directos (`usuario_permiso`)
 * no se consideran.
 */
const permisoDependencies = {
  usuarioRolRepository: createUsuarioRolRepository(db),
  permisoRepository: createPermisoRepository(db),
};

export const requirePermiso: RequirePermiso =
  createRequirePermiso(permisoDependencies);

/** Solo publica los permisos de la vista activa, sin exigir ninguno. */
export const requirePermisosActivos =
  createRequirePermisosActivos(permisoDependencies);
