/** Valores de `estado_lote` (misma lista que el enum del schema server). */
export const ESTADOS_LOTE = [
  'disponible',
  'consumido',
  'vencido',
  'defectuoso',
  'descartado',
] as const;

export type EstadoLote = (typeof ESTADOS_LOTE)[number];

export const ETIQUETAS_ESTADO_LOTE: Record<EstadoLote, string> = {
  disponible: 'Disponible',
  consumido: 'Consumido',
  vencido: 'Vencido',
  defectuoso: 'Defectuoso',
  descartado: 'Descartado',
};

/** Fila de `GET /lotes`. */
export type Lote = {
  id: string;
  codigoLote: string;
  idHospital: string;
  idFarmaco: string;
  /** Nombre comercial del fármaco, resuelto por el server. */
  farmacoNombre: string;
  fechaFabricacion: string | null;
  fechaVencimiento: string | null;
  cantidad: number;
  cantidadDisponible: number;
  /** Estado vigente. `null` si el lote no tiene estados activos. */
  estado: EstadoLote | null;
};

export type ListarLotesResponse = {
  filas: Lote[];
  total: number;
};

/** Fila de `GET /lotes/stock`: lote disponible de un fármaco en el hospital. */
export type StockLote = {
  id: string;
  codigoLote: string;
  fechaVencimiento: string | null;
  cantidadDisponible: number;
};

export type ListarStockResponse = {
  lotes: StockLote[];
  totalDisponible: number;
};

export type ListarLotesQuery = {
  hospitalId: string;
  q?: string;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina: number;
  porPagina: number;
};

/**
 * Body de `POST /lotes`. `fechaVencimiento` es obligatoria; la fabricación es
 * opcional porque no siempre viene en el remito o en la simbología.
 */
export type CrearLoteRequest = {
  hospitalId: string;
  codigoLote: string;
  idFarmaco: string;
  fechaFabricacion?: string | null;
  fechaVencimiento: string;
  cantidad: number;
};

export type ActualizarLoteRequest = {
  hospitalId: string;
  codigoLote: string;
  fechaFabricacion?: string | null;
  fechaVencimiento: string;
  cantidad: number;
};

/** Body de `POST /lotes/:id/estados`. */
export type RegistrarEstadoLoteRequest = {
  hospitalId: string;
  estado: EstadoLote;
};

/** Estados destino que gestiona la modal de baja de lote. */
export const ESTADOS_BAJA: EstadoLote[] = [
  'vencido',
  'defectuoso',
  'descartado',
];
