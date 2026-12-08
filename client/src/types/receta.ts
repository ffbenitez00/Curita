/** Valores de `estado_receta` (misma lista que el enum del schema server). */
export const ESTADOS_RECETA = ['disponible', 'consumida', 'vencida'] as const;

export type EstadoReceta = (typeof ESTADOS_RECETA)[number];

export const ETIQUETAS_ESTADO_RECETA: Record<EstadoReceta, string> = {
  disponible: 'Disponible',
  consumida: 'Consumida',
  vencida: 'Vencida',
};

/** Un cambio del historial de estados de la receta. */
export type CambioEstadoReceta = {
  numero: number;
  estado: EstadoReceta;
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  fecha: string;
};

/** Fila de `GET /recetas` y `GET /recetas/mias`. */
export type RecetaListado = {
  id: string;
  idHospital: string;
  idPaciente: string;
  idPersona: string;
  idFarmaco: string;
  pacienteNombre: string;
  pacienteApellido: string;
  farmacoNombre: string;
  /** Hospital que emitió la receta (visible en el portal del paciente). */
  hospitalNombre: string;
  unidades: number | null;
  /** Unidades que todavía se pueden retirar; `null` cuando la receta no fija tope. */
  unidadesPendientes: number | null;
  /** Suma de retiros vigentes; habilita o bloquea la edición. */
  unidadesRetiradas: number;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  /** Fecha-hora de emisión (`timestamptz`). */
  fechaAlta: string;
  estado: EstadoReceta | null;
  /** Último cambio de estado, con fecha y responsable. */
  ultimoCambioEstado: CambioEstadoReceta | null;
  /** El médico actual es el prescriptor y no hay retiros. */
  puedeEditar: boolean;
  /** El médico actual es el prescriptor y la receta sigue disponible. */
  puedeDarDeBaja: boolean;
};

/** Condición vigente del paciente contraindicada con el fármaco elegido. */
export type AlertaCondicionReceta = {
  id: string;
  nombre: string;
};

/** Receta vigente del paciente que interactúa con el fármaco elegido. */
export type AlertaRecetaVigente = {
  id: string;
  idFarmaco: string;
  farmacoNombre: string;
  fechaVencimiento: string | null;
  dosis: string | null;
  unidadesPendientes: number | null;
};

/** Respuesta de `GET /recetas/alertas`. */
export type AlertasReceta = {
  condiciones: AlertaCondicionReceta[];
  recetas: AlertaRecetaVigente[];
};

export type AlertasRecetaQuery = {
  hospitalId: string;
  idPaciente: string;
  idFarmaco: string;
};

export type ListarRecetasResponse = {
  filas: RecetaListado[];
  total: number;
  /** Presente cuando la paginación es por pacientes. */
  totalPacientes?: number;
};

export type ListarRecetasQuery = {
  /** Hospital de contexto; opcional para dispensación cross-hospital. */
  hospitalId?: string;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina: number;
  porPagina: number;
  /** Búsqueda por paciente (nombre/apellido/DNI) o fármaco. */
  q?: string;
  /** Estado vigente por el que filtrar (p. ej. `disponible` para dispensar). */
  estado?: EstadoReceta;
  /** Acota a las recetas de un paciente (búsqueda puntual al dispensar). */
  idPaciente?: string;
  /** Farmacia lo usa para ocultar recetas vencidas al dispensar. */
  soloVigentes?: boolean;
  /** Paginación por pacientes para vista staff. */
  paginarPorPaciente?: boolean;
};

/** Listado del portal del paciente: sin hospital, el server usa el actor. */
export type ListarMisRecetasQuery = {
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina: number;
  porPagina: number;
  estado?: EstadoReceta;
};

/**
 * Listado de emisiones. El servidor fuerza el prescriptor desde el actor; solo
 * con `recetas.ver_todos` se puede pedir el historial de otro médico. El
 * `hospitalId` es un filtro opcional, nunca un ámbito de autorización.
 */
export type ListarMisEmisionesQuery = {
  hospitalId?: string;
  idPersona?: string;
  q?: string;
  estado?: EstadoReceta;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina: number;
  porPagina: number;
};

/**
 * Detalle de `GET /recetas/:id` para la vista imprimible: paciente, médico
 * prescriptor, fármaco e institución.
 */
export type RecetaDetalle = {
  id: string;
  idHospital: string;
  idPaciente: string;
  /** Persona del médico prescriptor. */
  idPersona: string;
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  fechaAlta: string;
  estado: EstadoReceta | null;
  /** Historial completo de estados, en orden cronológico. */
  historial: CambioEstadoReceta[];
  paciente: {
    nombre: string;
    apellido: string;
    numeroDocumento: number;
    obraSocial: string | null;
  };
  medico: {
    nombre: string;
    apellido: string;
    numeroMatricula: string;
  };
  farmaco: {
    nombreComercial: string;
    descripcion: string | null;
    presentacion: string | null;
    cantidad: number | null;
    unidad: string | null;
    laboratorio: string | null;
  };
  hospital: {
    id: string;
    nombre: string;
    /** URL opaca del logo; `null` si el hospital no tiene. */
    logoUrl: string | null;
    cuit: string;
    telefono: string | null;
    direccion: string | null;
    ciudad: string | null;
    provincia: string | null;
  };
};

/** Body de `POST /recetas/:id/dispensaciones`: dispensación con el lote elegido. */
export type DispensarRecetaRequest = {
  hospitalId: string;
  idLote: string;
  cantidad: number;
};

/**
 * Resultado de la dispensación: stock restante del lote y unidades que quedan
 * por dispensar de la receta (`null` si no fija tope). `consumida` indica que
 * esta dispensación agotó las unidades y la receta dejó de estar disponible.
 */
export type DispensarRecetaResponse = {
  id: string;
  cantidadDisponible: number;
  unidadesPendientes: number | null;
  consumida: boolean;
};

/** Body de `POST /recetas`: emisión de una receta por el médico. */
export type CrearRecetaRequest = {
  hospitalId: string;
  idPaciente: string;
  /** Persona del médico que firma; sale de la sesión (`usuario.personaId`). */
  idPersona: string;
  idFarmaco: string;
  unidades?: number | null;
  dosis?: string | null;
  descripcion?: string | null;
  /** `AAAA-MM-DD`. */
  fechaVencimiento?: string | null;
};

/** Body de `PATCH /recetas/:id`: no cambia paciente ni médico. */
export type ActualizarRecetaRequest = {
  hospitalId: string;
  idFarmaco: string;
  unidades?: number | null;
  dosis?: string | null;
  descripcion?: string | null;
  fechaVencimiento?: string | null;
};

/** Ítem de `POST /recetas/lote`: el médico y el paciente salen del contexto. */
export type RecetaLoteItem = {
  idFarmaco: string;
  unidades?: number | null;
  dosis?: string | null;
  descripcion?: string | null;
  fechaVencimiento?: string | null;
};

/** Body de `POST /recetas/lote`: alta atómica de la consulta. */
export type CrearRecetasLoteRequest = {
  hospitalId: string;
  idPaciente: string;
  recetas: RecetaLoteItem[];
};

/** Respuesta de `POST /recetas/lote`. */
export type CrearRecetasLoteResponse = { ids: string[] };
