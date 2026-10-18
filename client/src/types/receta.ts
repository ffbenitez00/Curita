/** Valores de `estado_receta` (misma lista que el enum del schema server). */
export const ESTADOS_RECETA = ['disponible', 'consumida', 'vencida'] as const;

export type EstadoReceta = (typeof ESTADOS_RECETA)[number];

export const ETIQUETAS_ESTADO_RECETA: Record<EstadoReceta, string> = {
  disponible: 'Disponible',
  consumida: 'Consumida',
  vencida: 'Vencida',
};

/** Fila de `GET /recetas`. El listado resuelve nombres de paciente y fármaco. */
export type RecetaListado = {
  id: string;
  idHospital: string;
  idPaciente: string;
  idPersona: string;
  idFarmaco: string;
  pacienteNombre: string;
  pacienteApellido: string;
  farmacoNombre: string;
  unidades: number | null;
  /** Unidades que todavía se pueden retirar; `null` cuando la receta no fija tope. */
  unidadesPendientes: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  /** Fecha-hora de emisión (`timestamptz`). */
  fechaAlta: string;
  estado: EstadoReceta | null;
};

export type ListarRecetasResponse = {
  filas: RecetaListado[];
  total: number;
};

export type ListarRecetasQuery = {
  hospitalId: string;
  pagina: number;
  porPagina: number;
  /** Estado vigente por el que filtrar (p. ej. `disponible` para dispensar). */
  estado?: EstadoReceta;
  /** Acota a las recetas de un paciente (búsqueda puntual al dispensar). */
  idPaciente?: string;
};

/**
 * Detalle de `GET /recetas/:id` para la vista imprimible: paciente, médico
 * prescriptor, fármaco e institución.
 */
export type RecetaDetalle = {
  id: string;
  idHospital: string;
  idPaciente: string;
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  fechaAlta: string;
  estado: EstadoReceta | null;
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
