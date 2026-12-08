import { ROLES, type RolNombre } from './rol.constants.js';

/**
 * Jerarquía de roles de Curita. Cuanto menor es el número, mayor es la
 * jerarquía:
 *
 * ```
 * SUPER_ADMIN (0)
 * └── HOSPITAL_ADMIN (1)
 *     ├── MEDICO / ENFERMERO / FARMACEUTA (2)
 *     ├── RECEPCIONISTA / AUDITOR (2)
 *     └── PACIENTE (2)
 * ```
 *
 * Los roles de nivel 2 son hermanos: ninguno manda sobre otro. La jerarquía
 * decide quién puede otorgar o revocar autorizaciones, no qué permisos tiene
 * cada rol (eso sigue viviendo en `permiso_rol`).
 */
export const NIVEL_JERARQUIA: Record<RolNombre, number> = {
  SUPER_ADMIN: 0,
  HOSPITAL_ADMIN: 1,
  MEDICO: 2,
  ENFERMERO: 2,
  FARMACEUTA: 2,
  RECEPCIONISTA: 2,
  AUDITOR: 2,
  PACIENTE: 2,
};

export const ROLES_POR_JERARQUIA: RolNombre[] = [
  ROLES.SUPER_ADMIN,
  ROLES.HOSPITAL_ADMIN,
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.FARMACEUTA,
  ROLES.RECEPCIONISTA,
  ROLES.AUDITOR,
  ROLES.PACIENTE,
];

export const ROLES_PROFESIONALES = [
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.FARMACEUTA,
] as const;

export type RolProfesional = (typeof ROLES_PROFESIONALES)[number];

export type SubtipoProfesional = 'medico' | 'enfermero' | 'farmaceuta';

/** Nivel de un rol. Un rol desconocido queda en el nivel más bajo. */
export function nivelRol(rol: string): number {
  return NIVEL_JERARQUIA[rol as RolNombre] ?? Number.MAX_SAFE_INTEGER;
}

/** Nivel del actor: manda su rol de mayor jerarquía entre los roles activos. */
export function nivelActor(roles: readonly string[]): number {
  if (roles.length === 0) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Math.min(...roles.map(nivelRol));
}

/** El actor solo otorga roles de su mismo nivel o de un nivel inferior. */
export function puedeOtorgarRol(nivelDelActor: number, rol: string): boolean {
  return nivelRol(rol) >= nivelDelActor;
}

export function esRolGlobal(rol: string): boolean {
  return rol === ROLES.SUPER_ADMIN || rol === ROLES.PACIENTE;
}

export function esRolAdministrativo(rol: string): boolean {
  return rol === ROLES.SUPER_ADMIN || rol === ROLES.HOSPITAL_ADMIN;
}

export function esRolProfesional(rol: string): rol is RolProfesional {
  return (ROLES_PROFESIONALES as readonly string[]).includes(rol);
}

const SUBTIPO_POR_ROL: Record<RolProfesional, SubtipoProfesional> = {
  [ROLES.MEDICO]: 'medico',
  [ROLES.ENFERMERO]: 'enfermero',
  [ROLES.FARMACEUTA]: 'farmaceuta',
};

const ROL_POR_SUBTIPO: Record<SubtipoProfesional, RolProfesional> = {
  medico: ROLES.MEDICO,
  enfermero: ROLES.ENFERMERO,
  farmaceuta: ROLES.FARMACEUTA,
};

export function subtipoDeRol(rol: string): SubtipoProfesional | null {
  return esRolProfesional(rol) ? SUBTIPO_POR_ROL[rol] : null;
}

export function rolDeSubtipo(subtipo: SubtipoProfesional): RolProfesional {
  return ROL_POR_SUBTIPO[subtipo];
}
