import type { Sexo } from './auth';
import type { SubtipoProfesional } from './profesional';

/**
 * Roles de seguridad que se gestionan desde el modulo de usuarios.
 * La jerarquía de otorgamiento/revocación la valida el backend.
 */
export const ROLES_ASIGNABLES = [
  'SUPER_ADMIN',
  'HOSPITAL_ADMIN',
  'MEDICO',
  'ENFERMERO',
  'FARMACEUTA',
  'RECEPCIONISTA',
  'AUDITOR',
  'PACIENTE',
] as const;

export type RolAsignable = (typeof ROLES_ASIGNABLES)[number];

export const ROLES_ADMINISTRATIVOS: RolAsignable[] = [
  'SUPER_ADMIN',
  'HOSPITAL_ADMIN',
];

export const ROLES_GLOBALES: RolAsignable[] = ['SUPER_ADMIN', 'PACIENTE'];

export const ETIQUETAS_ROL: Record<RolAsignable, string> = {
  SUPER_ADMIN: 'Administrador global',
  HOSPITAL_ADMIN: 'Administrador de hospital',
  MEDICO: 'Médico',
  ENFERMERO: 'Enfermero',
  FARMACEUTA: 'Farmacéutico',
  RECEPCIONISTA: 'Recepcionista',
  AUDITOR: 'Auditor',
  PACIENTE: 'Paciente',
};

export const NIVEL_JERARQUIA: Record<RolAsignable, number> = {
  SUPER_ADMIN: 0,
  HOSPITAL_ADMIN: 1,
  MEDICO: 2,
  ENFERMERO: 2,
  FARMACEUTA: 2,
  RECEPCIONISTA: 2,
  AUDITOR: 2,
  PACIENTE: 2,
};

export const ROLES_PROFESIONALES: RolAsignable[] = [
  'MEDICO',
  'ENFERMERO',
  'FARMACEUTA',
];

export function esRolAdministrativo(rol: string): boolean {
  return (ROLES_ADMINISTRATIVOS as readonly string[]).includes(rol);
}

export function esRolGlobal(rol: string): boolean {
  return (ROLES_GLOBALES as readonly string[]).includes(rol);
}

export function esRolProfesional(rol: string): boolean {
  return (ROLES_PROFESIONALES as readonly string[]).includes(rol);
}

export function nivelRol(rol: string): number {
  return NIVEL_JERARQUIA[rol as RolAsignable] ?? Number.MAX_SAFE_INTEGER;
}

export function nivelActor(roles: readonly string[]): number {
  if (roles.length === 0) return Number.MAX_SAFE_INTEGER;
  return Math.min(...roles.map(nivelRol));
}

export function rolesOtorgables(actorRoles: readonly string[]): RolAsignable[] {
  const nivel = nivelActor(actorRoles);
  return ROLES_ASIGNABLES.filter((rol) => nivelRol(rol) >= nivel);
}

export type EstadoUsuario = 'activos' | 'bajas' | 'todos';

export const ETIQUETAS_ESTADO: Record<EstadoUsuario, string> = {
  activos: 'Activos',
  bajas: 'Dados de baja',
  todos: 'Todos',
};

export type PersonaResumen = {
  id: string;
  nombre: string;
  apellido: string;
};

export type AsignacionUsuario = {
  id: string;
  idUsuario: string;
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
  hospitalNombre: string | null;
  fechaAlta: string;
  fechaBaja: string | null;
  asignadoPor: PersonaResumen | null;
  revocadoPor: PersonaResumen | null;
  estado: 'activa' | 'revocada';
};

/** Fila de autorización visible en el listado: sin auditoría ni estado derivado. */
export type AsignacionResumen = {
  id: string;
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
  hospitalNombre: string | null;
  fechaAlta: string;
  fechaBaja: string | null;
};

export type HospitalResumen = { id: string; nombre: string };

export type Usuario = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento?: number | string | null;
  sexo?: Sexo;
  fechaNacimiento?: string | null;
  fechaBaja: string | null;
  roles: string[];
  asignaciones: AsignacionResumen[];
  hospitales: HospitalResumen[];
  /** Subtipo profesional de la persona (presente en el listado del server). */
  tipo?: SubtipoProfesional | null;
  /** Especialidades activas del profesional (solo medicos pueden tenerlas). */
  especialidadIds?: string[];
};

export type UsuarioDetalle = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento?: number | string | null;
  sexo?: Sexo;
  fechaNacimiento?: string | null;
  telefono: string | null;
  domicilio: string | null;
  fechaAlta: string;
  fechaBaja: string | null;
  mustChangePassword: boolean;
  roles: string[];
  asignaciones: AsignacionUsuario[];
  hospitales: HospitalResumen[];
};

export type ListarUsuariosQuery = {
  /** Solo SUPER_ADMIN global puede omitirlo para ver todos los hospitales. */
  hospitalId?: string;
  q?: string;
  rol?: RolAsignable;
  estado?: EstadoUsuario;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina?: number;
  porPagina?: number;
};

export type RolAsignacionRequest = {
  rol: RolAsignable;
  idHospital?: string | null;
  numeroMatricula?: string;
  idEspecialidades?: string[];
};

export type RolInicialRequest = RolAsignacionRequest;

export type CrearUsuarioRequest = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento?: string;
  sexo: Sexo;
  telefono?: string;
  email: string;
  domicilio?: string;
  password: string;
  passwordConfirmacion: string;
  rolInicial?: RolInicialRequest;
  roles?: RolAsignacionRequest[];
  /**
   * Confirmación para vincular la cuenta a una persona preexistente sin
   * usuario (creada por recepción). El primer intento responde 409
   * `PERSONA_SIN_USUARIO`.
   */
  reutilizarPersona?: boolean;
};

export type DisponibilidadUsuarioEstado =
  'disponible' | 'persona_sin_usuario' | 'usuario_activo' | 'usuario_inactivo';

export type DisponibilidadUsuario = {
  estado: DisponibilidadUsuarioEstado;
  persona?: {
    id: string;
    nombre: string;
    apellido: string;
    numeroDocumento: number;
    fechaNacimiento: string | null;
    sexo: Sexo;
    telefono: string | null;
    email: string | null;
    domicilio: string | null;
  };
  idUsuario?: string;
};

export type ActualizarUsuarioRequest = {
  nombre?: string;
  apellido?: string;
  fechaNacimiento?: string | null;
  sexo?: Sexo;
  telefono?: string;
  email?: string;
  domicilio?: string;
};

export type ResetPasswordUsuarioRequest = {
  password: string;
  passwordConfirmacion: string;
};

export type AgregarRolRequest = RolAsignacionRequest;
