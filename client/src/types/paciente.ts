export type Sexo = 'Masculino' | 'Femenino' | 'Otro';

/** Ficha del paciente: datos de persona (globales) + obra social. */
export type Paciente = {
  idPersona: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string | null;
  sexo: Sexo;
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
  obraSocial: string | null;
};

/** `GET /pacientes` devuelve filas paginadas sin metadatos de página. */
export type ListarPacientesResponse = {
  filas: Paciente[];
  total: number;
};

export type ListarPacientesQuery = {
  search?: string;
  obraSocial?: string;
  /** Pacientes del hospital derivados de sus turnos (opcional). */
  hospitalId?: string;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina: number;
  porPagina: number;
};

// El documento viaja como string en el form y se convierte a número al enviar.
export type CrearPacienteRequest = {
  idPersona?: string;
  nombre?: string;
  apellido?: string;
  numeroDocumento?: number;
  fechaNacimiento?: string | null;
  sexo?: Sexo;
  telefono?: string | null;
  email?: string | null;
  domicilio?: string | null;
  obraSocial?: string | null;
};

export type DisponibilidadPacienteEstado =
  'disponible' | 'persona_sin_cuenta' | 'con_cuenta_sin_rol' | 'ya_paciente';

export type DisponibilidadPaciente = {
  estado: DisponibilidadPacienteEstado;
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
    obraSocial: string | null;
  };
};

/**
 * Body de `POST /personas`: alta rápida desde recepción. Misma forma que el
 * alta de paciente, sin usuario asociado. El server exige DNI más al menos un
 * medio de contacto (teléfono o email).
 */
export type CrearPersonaRequest = CrearPacienteRequest;

/** `PATCH /pacientes/:idPersona`: todos los datos menos el documento. */
export type ActualizarPacienteRequest = {
  nombre?: string;
  apellido?: string;
  fechaNacimiento?: string | null;
  sexo?: Sexo;
  telefono?: string | null;
  email?: string | null;
  domicilio?: string | null;
  obraSocial?: string | null;
};
