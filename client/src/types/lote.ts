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
  idHospital: string;
  idFarmaco: string;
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
  fechaVencimiento: string | null;
  cantidadDisponible: number;
};

export type ListarStockResponse = {
  lotes: StockLote[];
  totalDisponible: number;
};

export type ListarLotesQuery = {
  hospitalId: string;
  pagina: number;
  porPagina: number;
};

/** Body de `POST /lotes`: las fechas viajan como `AAAA-MM-DD` o null. */
export type CrearLoteRequest = {
  hospitalId: string;
  idFarmaco: string;
  fechaFabricacion?: string | null;
  fechaVencimiento?: string | null;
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
