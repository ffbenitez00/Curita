import { apiFetch } from '@/lib/http';
import type {
  ActualizarLoteRequest,
  CrearLoteRequest,
  ListarLotesQuery,
  ListarLotesResponse,
  ListarStockResponse,
  RegistrarEstadoLoteRequest,
} from '@/types/lote';

/** `GET /lotes`: el stock tiene ámbito de hospital. */
export function listar(query: ListarLotesQuery): Promise<ListarLotesResponse> {
  const params = new URLSearchParams({
    hospitalId: query.hospitalId,
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  if (query.q) params.set('q', query.q);
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  return apiFetch<ListarLotesResponse>(`/lotes?${params.toString()}`);
}

/** `GET /lotes/stock`: lotes disponibles de un fármaco en el hospital. */
export function listarStock(
  hospitalId: string,
  idFarmaco: string,
): Promise<ListarStockResponse> {
  const params = new URLSearchParams({ hospitalId, idFarmaco });
  return apiFetch<ListarStockResponse>(`/lotes/stock?${params.toString()}`);
}

/** Alta de lote: `POST /lotes` (gate `lotes.recibir` + rol admin). */
export function crear(payload: CrearLoteRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/lotes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function actualizar(
  id: string,
  payload: ActualizarLoteRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/lotes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Cambio de estado de lote (baja, descarte, consumo): `lotes.*` según destino. */
export function registrarEstado(
  id: string,
  payload: RegistrarEstadoLoteRequest,
): Promise<{ id: string; estado: string }> {
  return apiFetch<{ id: string; estado: string }>(`/lotes/${id}/estados`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
