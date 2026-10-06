import type { Sexo } from './auth';

/**
 * Catalogo de roles que el endpoint de usuarios acepta. SUPER_ADMIN y PACIENTE
 * no son asignables desde la API, asi que no llegan al formulario.
 */
export const ROLES_ASIGNABLES = [
  'HOSPITAL_ADMIN',
  'MEDICO',
  'ENFERMERO',
  'FARMACEUTA',
  'RECEPCIONISTA',
  'AUDITOR',
] as const;

export type RolAsignable = (typeof ROLES_ASIGNABLES)[number];

export const ROLES_PROFESIONALES: RolAsignable[] = [
  'MEDICO',
  'ENFERMERO',
  'FARMACEUTA',
];

export const ETIQUETAS_ROL: Record<RolAsignable, string> = {
  HOSPITAL_ADMIN: 'Administrador de hospital',
  MEDICO: 'Médico',
  ENFERMERO: 'Enfermero',
  FARMACEUTA: 'Farmacéutico',
  RECEPCIONISTA: 'Recepcionista',
  AUDITOR: 'Auditor',
};

export function esRolProfesional(rol: string): boolean {
  return (ROLES_PROFESIONALES as string[]).includes(rol);
}

export type EstadoUsuario = 'activos' | 'bajas' | 'todos';

export const ETIQUETAS_ESTADO: Record<EstadoUsuario, string> = {
  activos: 'Activos',
  bajas: 'Dados de baja',
  todos: 'Todos',
};

export type Usuario = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  fechaBaja: string | null;
  roles: string[];
};

export type UsuarioRol = {
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
};

export type UsuarioDetalle = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  fechaBaja: string | null;
  roles: UsuarioRol[];
};

export type ListarUsuariosQuery = {
  hospitalId: string;
  q?: string;
  rol?: RolAsignable;
  estado?: EstadoUsuario;
  pagina?: number;
  porPagina?: number;
};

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
  roles: RolAsignable[];
  numeroMatricula?: string;
};

export type ActualizarUsuarioRequest = {
  nombre?: string;
  apellido?: string;
  telefono?: string;
  email?: string;
  domicilio?: string;
};

export type AgregarRolRequest = {
  rol: RolAsignable;
  numeroMatricula?: string;
};