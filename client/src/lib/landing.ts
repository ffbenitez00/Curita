import type { Session } from '@/types/auth';
import { resolveVistaInicial, homeDeVista } from './vista-utils';

const SUPER_ADMIN = 'SUPER_ADMIN';
const PACIENTE = 'PACIENTE';

function tieneRolGlobal(session: Session, nombre: string): boolean {
  return session.roles.some(
    (rol) => rol.idHospital === null && rol.nombre === nombre,
  );
}

export function resolveLanding(session: Session): string {
  const vista = resolveVistaInicial(session);
  if (vista) {
    return homeDeVista(vista);
  }

  // Sin vista resoluble: se decide por los roles globales.
  if (tieneRolGlobal(session, SUPER_ADMIN)) {
    return '/dashboard';
  }

  if (tieneRolGlobal(session, PACIENTE)) {
    return '/portal';
  }

  return '/sin-acceso';
}
