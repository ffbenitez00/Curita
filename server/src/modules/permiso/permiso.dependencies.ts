import { db, withTransaction } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createRolRepository } from '../rol/rol.repository.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createPermisoRepository } from './permiso.repository.js';
import { createPermisoService } from './permiso.service.js';

export const permisoService = createPermisoService({
  permisoRepository: createPermisoRepository(db),
  rolRepository: createRolRepository(db),
  // El reemplazo de permisos son tres writes sobre `permiso_rol`: van juntos o
  // no van.
  transaction: (fn) =>
    withTransaction(async (tx) =>
      fn({
        rolRepository: createRolRepository(tx),
        permisoRepository: createPermisoRepository(tx),
      }),
    ),
});

const authz = {
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
};

/**
 * `permiso` y `permiso_rol` son globales: no tienen `id_hospital`. Ver la
 * matriz es de lectura y le sirve a la administracion del hospital; cambiar los
 * permisos de un rol los cambia para todos los hospitales del sistema, asi que
 * es del `SUPER_ADMIN` global.
 */
export const permisoRequireAdmin = createRequireActor(authz)({
  roles: [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN],
});

export const permisoRequireSuperAdmin = createRequireActor(authz)({
  rolGlobal: [ROLES.SUPER_ADMIN],
});
