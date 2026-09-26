import type { Session } from '@/types/auth';

export function esPaciente(session: Session): boolean {
  return session.roles.some((rol) => rol.idHospital === null && rol.nombre === 'PACIENTE');
}

export type PatientLanding = '/portal' | '/sin-acceso';

export function resolveLanding(session: Session): PatientLanding {
  return esPaciente(session) ? '/portal' : '/sin-acceso';
}
