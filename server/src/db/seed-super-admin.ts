import { db, pool } from '../db.js';
import { ROLES } from '../modules/rol/rol.constants.js';
import {
  createRolRepository,
  type RolRepository,
} from '../modules/rol/rol.repository.js';
import {
  createUsuarioRolRepository,
  type UsuarioRolRepository,
} from '../modules/usuario/usuarioRol.repository.js';
import {
  createUsuarioRepository,
  type UsuarioRepository,
} from '../modules/usuario/usuario.repository.js';

type UsuarioLookup = Pick<UsuarioRepository, 'buscarPorEmailConCredenciales'>;

export type SeedSuperAdminResult =
  'assigned' | 'already-assigned' | 'user-not-found' | 'role-not-found';

export async function runSeedSuperAdmin({
  email,
  usuario,
  usuarioRol,
  rol,
}: {
  email: string;
  usuario: UsuarioLookup;
  usuarioRol: UsuarioRolRepository;
  rol: RolRepository;
}): Promise<SeedSuperAdminResult> {
  const encontrado = await usuario.buscarPorEmailConCredenciales(email);
  if (!encontrado || encontrado.fechaBaja !== null) {
    return 'user-not-found';
  }

  const asignaciones = await usuarioRol.listarAsignacionesActivas(
    encontrado.id,
  );
  const yaEsSuper = asignaciones.some(
    (a) => a.rolNombre === ROLES.SUPER_ADMIN && a.idHospital === null,
  );
  if (yaEsSuper) {
    return 'already-assigned';
  }

  const rolSuper = await rol.buscarPorNombre(ROLES.SUPER_ADMIN);
  if (!rolSuper) {
    return 'role-not-found';
  }

  await usuarioRol.asignar({
    idUsuario: encontrado.id,
    idRol: rolSuper.id,
    idHospital: null,
  });
  return 'assigned';
}

async function main(): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim();
  if (!email) {
    console.error('Falta la variable SUPER_ADMIN_EMAIL.');
    process.exitCode = 1;
    return;
  }
  const resultado = await runSeedSuperAdmin({
    email,
    usuario: createUsuarioRepository(db),
    usuarioRol: createUsuarioRolRepository(db),
    rol: createRolRepository(db),
  });
  const mensajes: Record<SeedSuperAdminResult, string> = {
    assigned: `SUPER_ADMIN asignado a ${email}.`,
    'already-assigned': `${email} ya tiene SUPER_ADMIN global.`,
    'user-not-found': `No existe un usuario activo con ${email}.`,
    'role-not-found': 'El rol SUPER_ADMIN no está sembrado.',
  };
  console.log(mensajes[resultado]);
  if (resultado === 'user-not-found' || resultado === 'role-not-found') {
    process.exitCode = 1;
  }
}

if (process.argv[1]?.endsWith('seed-super-admin.ts')) {
  main()
    .catch((error: unknown) => {
      console.error('Error al sembrar SUPER_ADMIN:', error);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
