/** Estados posibles del estudio: la verificacion termina en aceptado o rechazado. */
export type EstadoEstudio =
  'pendiente' | 'en_revision' | 'aceptado' | 'rechazado';

/**
 * Fila de `GET /estudios`: el server resuelve la identidad del paciente y el
 * estado vigente para que la pantalla de verificacion no haga consultas por
 * fila. `estado` es null si el estudio no tiene estados activos.
 */
export type EstudioListado = {
  id: string;
  idPaciente: string;
  idHospital: string | null;
  descripcion: string;
  fechaEstudio: string | null;
  observaciones: string | null;
  adjuntoUrl: string | null;
  fechaAlta: string;
  pacienteNombre: string;
  pacienteApellido: string;
  pacienteNumeroDocumento: number;
  estado: EstadoEstudio | null;
  numeroEstado: number | null;
  cantidadAdjuntos: number;
};

/** Archivo privado de un estudio; se descarga con `GET /estudios/:id/adjuntos/:id`. */
export type AdjuntoEstudio = {
  id: string;
  nombreOriginal: string;
  mime: string;
  tamano: number;
  fechaAlta: string;
};

export type CondicionEstudio = {
  id: string;
  nombre: string;
  tipo: string | null;
};

export type HistorialEstudio = {
  numero: number;
  estado: EstadoEstudio;
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  observacion: string | null;
  fecha: string;
};

/** `GET /estudios/:id`: fila del listado + condiciones, archivos e historial. */
export type EstudioDetalle = EstudioListado & {
  condiciones: CondicionEstudio[];
  adjuntos: AdjuntoEstudio[];
  historial: HistorialEstudio[];
};

export type ListarEstudiosQuery = {
  idPaciente?: string;
  idHospital?: string;
  estado?: EstadoEstudio;
  numeroDocumento?: number;
  q?: string;
  idCondicion?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina: number;
  porPagina: number;
};

export type ListarEstudiosResponse = {
  filas: EstudioListado[];
  total: number;
};

/** Campos del formulario multipart de alta. Un paciente no manda `idPaciente`. */
export type CrearEstudioRequest = {
  idPaciente?: string;
  descripcion: string;
  fechaEstudio?: string | null;
  observaciones?: string | null;
  idCondiciones: string[];
  archivos: File[];
};

export type ActualizarEstudioRequest = {
  descripcion?: string;
  fechaEstudio?: string | null;
  observaciones?: string | null;
  idCondiciones?: string[];
  idsAdjuntosEliminar?: string[];
  archivos?: File[];
};

export type RegistrarEstadoEstudioRequest = {
  estado: EstadoEstudio;
  observacion?: string | null;
};

/** Fila de `estado_estudio` que devuelve `POST /estudios/:id/estados`. */
export type EstadoEstudioActual = {
  numero: number;
  estado: EstadoEstudio;
  idUsuario: string | null;
  observacion: string | null;
  fecha: string;
};

/**
 * Condicion derivada de los estudios aceptados del paciente.
 * `GET /pacientes/:idPersona/condiciones` (motor de condiciones).
 */
export type CondicionPaciente = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
};
