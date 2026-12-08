/** Estados de la maquina de estados de un turno. */
export type EstadoTurno =
  | 'inactivo'
  | 'disponible'
  | 'solicitado'
  | 'en_espera'
  | 'en_atencion'
  | 'atendido'
  | 'cancelado'
  /** Cerró por ausencia: pasó la tolerancia sin que el paciente llegara. */
  | 'ausente';

/** Fila de `GET /turnos` (calendario y listados). */
export type TurnoListado = {
  id: string;
  /** Hospital del turno. El portal multi-hospital lo usa para reservar. */
  idHospital: string;
  hospitalNombre: string;
  /** URL opaca del logo del hospital; `null` si no tiene. */
  hospitalLogoUrl: string | null;
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** `HH:MM:SS` tal como lo devuelve PostgreSQL. */
  horaInicio: string;
  horaFin: string;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio: string | null;
  /** `null` solo si el turno quedo sin estados activos (dato inconsistente). */
  estado: EstadoTurno | null;
  idPaciente: string | null;
  /** Datos de presentacion resueltos por el server (join). */
  medicoNombre: string;
  medicoApellido: string;
  especialidadNombre: string;
  /** Numero del consultorio asignado; `null` si el turno no tiene. */
  consultorioNumero: number | null;
  /** Datos del paciente del estado vigente; `null` si el turno esta libre. */
  pacienteNombre: string | null;
  pacienteApellido: string | null;
  pacienteNumeroDocumento: number | null;
  /** Minutos de tolerancia configurados en el hospital del turno. */
  minutosTolerancia: number;
};

/** Detalle de `GET /turnos/:id`. */
export type TurnoDetalle = {
  id: string;
  idHospital: string;
  hospitalNombre: string;
  /** URL opaca del logo del hospital; `null` si no tiene. */
  hospitalLogoUrl: string | null;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  medicoNombre: string;
  medicoApellido: string;
  especialidadNombre: string;
  consultorioNumero: number | null;
};

export type EstadoTurnoActual = {
  numero: number;
  estado: EstadoTurno;
  idUsuario: string | null;
  idPaciente: string | null;
  /** ISO timestamp del alta del estado. */
  fecha: string;
};

export type TurnoConEstado = {
  turno: TurnoDetalle;
  estado: EstadoTurnoActual | null;
};

/** `GET /turnos` devuelve filas paginadas sin metadatos de pagina. */
export type ListarTurnosResponse = {
  filas: TurnoListado[];
  total: number;
};

export type ListarTurnosQuery = {
  /**
   * Hospital activo. Sin hospital el server agrega los turnos de todos los
   * hospitales activos (portal del paciente global).
   */
  hospitalId?: string;
  fechaDesde: string;
  fechaHasta: string;
  idPersona?: string;
  idEspecialidad?: string;
  idConsultorio?: string;
  estado?: EstadoTurno;
  /** DNI del paciente asignado al turno (busqueda en recepcion). */
  numeroDocumento?: number;
  orden?: 'fecha';
  direccion?: 'asc' | 'desc';
  pagina?: number;
  porPagina?: number;
};

/** Body de `POST /turnos`. */
export type CrearTurnoRequest = {
  hospitalId: string;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio?: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

export type DiaSemanaIso = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Body de `POST /turnos/tandas`. */
export type CrearTandaRequest = {
  hospitalId: string;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio?: string | null;
  dias: {
    desde: string;
    hasta: string;
    /** Convencion ISO: 1 = lunes ... 7 = domingo. */
    diasSemana: number[];
  };
  franja: {
    horaInicio: string;
    horaFin: string;
  };
  cantidadTurnos: number;
  /** `false` deja la tanda inactiva hasta publicarla desde el calendario. */
  publicarInmediatamente?: boolean;
};

export type MotivoOmitidoTanda = 'medico' | 'consultorio' | 'pasado';

export type OmitidoTanda = {
  fecha: string;
  horaInicio: string;
  horaFin: string;
  motivo: MotivoOmitidoTanda;
};

/** Respuesta de `POST /turnos/tandas`. */
export type CrearTandaResponse = {
  creados: number;
  omitidos: OmitidoTanda[];
};

/** Body de `PATCH /turnos/:id/consultorio`. */
export type ActualizarConsultorioRequest = {
  hospitalId: string;
  idConsultorio: string | null;
};

/** Body de `POST /turnos/bajas`. */
export type BajaTurnosRequest = {
  hospitalId: string;
  ids: string[];
};

export type MotivoBajaTurno = 'no_encontrado' | 'estado_no_habilitado';

export type BajaTurnosResponse = {
  dadosDeBaja: string[];
  omitidos: { idTurno: string; motivo: MotivoBajaTurno }[];
};

/** Body de `POST /turnos/publicar`. */
export type PublicarTurnosRequest = {
  hospitalId: string;
  ids: string[];
};

export type MotivoOmitidoPublicacion = 'no_encontrado' | 'estado_no_habilitado';

export type PublicarTurnosResponse = {
  publicados: string[];
  omitidos: { idTurno: string; motivo: MotivoOmitidoPublicacion }[];
};

export type Consultorio = {
  id: string;
  numero: number;
  idHospital: string;
};

/** Médico habilitado para programar tandas, con sus especialidades. */
export type MedicoTandaListado = {
  idPersona: string;
  nombre: string;
  apellido: string;
  especialidadIds: string[];
};

export type EspecialidadListado = {
  id: string;
  nombre: string;
};

/** Catálogo de `GET /turnos/catalogo-tanda` (`turnos.programar`). */
export type CatalogoTanda = {
  medicos: MedicoTandaListado[];
  especialidades: EspecialidadListado[];
};

/** Body de `POST /consultorios`. */
export type CrearConsultorioRequest = {
  hospitalId: string;
  numero: number;
};

/** Body de `POST /turnos/:id/estados`. */
export type RegistrarEstadoTurnoRequest = {
  hospitalId: string;
  estado: EstadoTurno;
  idPaciente?: string | null;
  /** Reporte clínico obligatorio al finalizar la atención. */
  diagnostico?: string | null;
  observacion?: string | null;
};

/** Query de `GET /turnos/sala-espera` (turnos propios del médico). */
export type ListarSalaEsperaQuery = {
  hospitalId: string;
  /** Sin fecha el server usa el día actual en GMT-3. */
  fecha?: string;
};

/** Body de `POST /turnos/:id/visitas`. */
export type RegistrarVisitaRequest = {
  hospitalId: string;
  idPaciente: string;
  numeroEstadoTurno: number;
  observacion?: string | null;
  diagnostico?: string | null;
};

/** Body de `POST /turnos/manual` (asignacion desde recepcion). */
export type AsignarTurnoManualRequest = {
  hospitalId: string;
  idTurno: string;
  idPaciente: string;
};

/** Body de `POST /turnos/:id/solicitar` (portal del paciente). */
export type SolicitarTurnoRequest = {
  hospitalId: string;
  idPaciente: string;
};

/** Body de `POST /turnos/:id/cancelar` (el paciente libera su solicitud). */
export type CancelarSolicitudTurnoRequest = {
  hospitalId: string;
};

/** Body de `POST /turnos/ausentes` (cierre masivo por ausencia). */
export type MarcarAusentesRequest = {
  hospitalId: string;
  fecha: string;
};

export type MarcarAusentesResponse = {
  actualizados: string[];
};

/** Visita del historico operativo (`GET /visitas`). */
export type Visita = {
  id: string;
  idPaciente: string;
  idTurno: string;
  numeroEstadoTurno: number;
  observacion: string | null;
  diagnostico: string | null;
  /** ISO timestamp del alta de la visita. */
  fechaAlta: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  medicoNombre: string;
  medicoApellido: string;
  especialidadNombre: string;
};

export type ListarVisitasQuery = {
  idPaciente?: string;
  idTurno?: string;
  limite?: number;
};
