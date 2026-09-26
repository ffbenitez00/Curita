import type { Session } from '@/types/auth';

const SUPER_ADMIN = 'SUPER_ADMIN';
const PACIENTE = 'PACIENTE';

function tieneRolGlobal(session: Session, nombre: string): boolean {
  return session.roles.some(
    (rol) => rol.idHospital === null && rol.nombre === nombre,
  );
}

export function resolveLanding(session: Session): string {
  if (tieneRolGlobal(session, SUPER_ADMIN)) {
    return '/dashboard';
  }

  if (session.hospitales.length === 1) {
    return `/portal/${session.hospitales[0].id}`;
  }

  if (session.hospitales.length > 1) {
    return '/portal/select';
  }

  if (tieneRolGlobal(session, PACIENTE)) {
    return '/portal';
  }

  return '/sin-acceso';
}
