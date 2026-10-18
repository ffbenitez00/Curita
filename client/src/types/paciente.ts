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
  pagina: number;
  porPagina: number;
};

// El documento viaja como string en el form y se convierte a número al enviar.
export type CrearPacienteRequest = {
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento?: string | null;
  sexo: Sexo;
  telefono?: string | null;
  email?: string | null;
  domicilio?: string | null;
  obraSocial?: string | null;
};
