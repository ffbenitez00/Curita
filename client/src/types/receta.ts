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
