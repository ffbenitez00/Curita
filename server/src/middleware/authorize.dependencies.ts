import { db } from '../db.js';
import { createPermisoRepository } from '../modules/permiso/permiso.repository.js';
import { createUsuarioRolRepository } from '../modules/usuario/usuarioRol.repository.js';
import { createRequirePermiso, type RequirePermiso } from './authorize.js';

/**
 * Instancia de autorizacion por permiso que usan todas las rutas. Compone los
 * permisos del rol de la vista activa (`X-Rol-Activo`) por request, igual que
 * `/auth/me`: sin cache entre requests. Los permisos directos (`usuario_permiso`)
 * no se consideran.
 */
export const requirePermiso: RequirePermiso = createRequirePermiso({
  usuarioRolRepository: createUsuarioRolRepository(db),
  permisoRepository: createPermisoRepository(db),
});
