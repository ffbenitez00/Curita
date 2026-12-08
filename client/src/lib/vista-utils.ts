import type { Session, SessionRol } from '@/types/auth';
import type { Vista } from '@/context/VistaContextValue';

export const ROLES_STAFF: readonly string[] = [
  'HOSPITAL_ADMIN',
  'MEDICO',
  'ENFERMERO',
  'FARMACEUTA',
  'RECEPCIONISTA',
  'AUDITOR',
];

// Identidad estable de una vista. El idRol solo no alcanza: el mismo rol
// asignado en dos hospitales produce dos vistas distintas con el mismo idRol.
export function idVista(idRol: string, idHospital: string | null): string {
  return `${idRol}:${idHospital ?? 'global'}`;
}

function esStaff(nombre: string): boolean {
  return ROLES_STAFF.includes(nombre);
}

function hospitalDeSession(session: Session, idHospital: string | null) {
  if (!idHospital) return null;
  return session.hospitales.find((h) => h.id === idHospital) ?? null;
}

function aVista(session: Session, rol: SessionRol): Vista {
  const hospital = hospitalDeSession(session, rol.idHospital);
  return {
    id: idVista(rol.id, rol.idHospital),
    idRol: rol.id,
    nombre: rol.nombre,
    idHospital: rol.idHospital,
    hospitalNombre: hospital?.nombre ?? null,
    hospitalLogoUrl: hospital?.logoUrl ?? null,
  };
}

// Una asignacion de rol por hospital. El mismo rol en dos hospitales son dos
// vistas; el mismo rol global es una sola vista.
export function vistasDeSession(session: Session | null): Vista[] {
  if (!session) return [];

  const vistas = new Map<string, Vista>();
  for (const rol of session.roles) {
    const id = idVista(rol.id, rol.idHospital);
    if (!vistas.has(id)) {
      vistas.set(id, aVista(session, rol));
    }
  }
  return Array.from(vistas.values());
}

export function resolveVistaInicial(session: Session | null): Vista | null {
  if (!session) return null;

  // SUPER_ADMIN global tiene prioridad
  const superAdmin = session.roles.find(
    (r) => r.nombre === 'SUPER_ADMIN' && r.idHospital === null,
  );
  if (superAdmin) return aVista(session, superAdmin);

  // Staff roles (con hospital)
  const staffRole = session.roles.find(
    (r) => r.idHospital !== null && esStaff(r.nombre),
  );
  if (staffRole) return aVista(session, staffRole);

  // PACIENTE global
  const paciente = session.roles.find(
    (r) => r.nombre === 'PACIENTE' && r.idHospital === null,
  );
  if (paciente) return aVista(session, paciente);

  return null;
}

export function homeDeVista(_vista: Vista): string {
  // Plan 012: toda vista (SUPER_ADMIN, staff o PACIENTE) desemboca en
  // `/dashboard`. El area `/portal` se elimino y el menu se adapta al rol
  // activo dentro del dashboard.
  return '/dashboard';
}

/** `MEDICO · Hospital Norte` o `SUPER_ADMIN` (vista global). */
export function etiquetaDeVista(
  vista: Pick<Vista, 'nombre' | 'hospitalNombre'>,
): string {
  return vista.hospitalNombre
    ? `${vista.nombre} · ${vista.hospitalNombre}`
    : vista.nombre;
}
