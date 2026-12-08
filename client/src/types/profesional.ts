/** Subtipo en el que está registrado el profesional. */
export type SubtipoProfesional = 'medico' | 'enfermero' | 'farmaceuta';

export const ETIQUETAS_SUBTIPO: Record<SubtipoProfesional, string> = {
  medico: 'Médico',
  enfermero: 'Enfermero',
  farmaceuta: 'Farmacéuta',
};

export function etiquetaSubtipo(tipo: SubtipoProfesional | null): string {
  return tipo ? ETIQUETAS_SUBTIPO[tipo] : 'Sin tipo';
}

/** Fila del listado `GET /profesionales`. */
export type Profesional = {
  idPersona: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  /** `null` si la persona es profesional sin subtipo registrado. */
  tipo: SubtipoProfesional | null;
  especialidadIds: string[];
};

/** Catálogo `GET /especialidades`. */
export type Especialidad = { id: string; nombre: string };

/** Query de `GET /profesionales` (paginado por el server). */
export type ListarProfesionalesQuery = {
  idEspecialidad?: string;
  idHospital?: string;
  soloActivos?: boolean;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina?: number;
  porPagina?: number;
};

export type ListarProfesionalesResponse = {
  filas: Profesional[];
  total: number;
};

/** Body de `POST /profesionales/:idPersona/especialidades`. */
export type AsignarEspecialidadRequest = {
  idEspecialidad: string;
  /** Hospital en alcance; el server valida que el médico tenga rol activo ahí. */
  idHospital?: string;
};

export type DisponibilidadProfesional = {
  estado:
    | 'disponible'
    | 'persona_sin_cuenta'
    | 'con_cuenta_sin_subtipo'
    | 'ya_profesional';
  persona?: {
    id: string;
    nombre: string;
    apellido: string;
    numeroDocumento: number;
  };
  idUsuario?: string;
  subtipos?: SubtipoProfesional[];
};

export type CrearProfesionalRequest = {
  idPersona?: string;
  nombre?: string;
  apellido?: string;
  numeroDocumento?: number;
  fechaNacimiento?: string | null;
  sexo?: 'Masculino' | 'Femenino' | 'Otro';
  telefono?: string | null;
  email?: string | null;
  domicilio?: string | null;
  password?: string;
  passwordConfirmacion?: string;
  subtipo: SubtipoProfesional;
  numeroMatricula: string;
  idEspecialidades?: string[];
  idHospital?: string;
};
