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
  /** `null` si la persona es profesional sin subtipo registrado. */
  tipo: SubtipoProfesional | null;
  especialidadIds: string[];
};

export type ListarProfesionalesResponse = {
  filas: Profesional[];
  total: number;
};

export type ListarProfesionalesQuery = {
  idEspecialidad?: string;
  pagina: number;
  porPagina: number;
};

/** Catálogo `GET /especialidades`. */
export type Especialidad = { id: string; nombre: string };

/** Body de `POST /profesionales/:idPersona/especialidades`. */
export type AsignarEspecialidadRequest = { idEspecialidad: string };
