import { apiFetch } from '@/lib/http';
import type {
  CrearLoteRequest,
  ListarLotesQuery,
  ListarLotesResponse,
  RegistrarEstadoLoteRequest,
  RegistrarRetiroRequest,
} from '@/types/lote';

/** `GET /lotes`: el stock tiene ámbito de hospital. */
export function listar(query: ListarLotesQuery): Promise<ListarLotesResponse> {
  const params = new URLSearchParams({
    hospitalId: query.hospitalId,
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  return apiFetch<ListarLotesResponse>(`/lotes?${params.toString()}`);
}

/** Alta de lote: `POST /lotes` (gate `lotes.recibir` + rol admin). */
export function crear(payload: CrearLoteRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/lotes', {
    method: 'POST',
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

/** Retiro/despacho de stock: `POST /lotes/:id/retiros` (gate `lotes.despachar`). */
export function registrarRetiro(
  id: string,
  payload: RegistrarRetiroRequest,
): Promise<{ id: string; cantidad: number }> {
  return apiFetch<{ id: string; cantidad: number }>(`/lotes/${id}/retiros`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
