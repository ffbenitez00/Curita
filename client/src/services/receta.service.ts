import { apiFetch } from '@/lib/http';
import type {
  CrearRecetaRequest,
  DispensarRecetaRequest,
  DispensarRecetaResponse,
  ListarRecetasQuery,
  ListarRecetasResponse,
  RecetaDetalle,
} from '@/types/receta';

/** `GET /recetas`: el listado tiene ámbito de hospital (gate `recetas.ver`). */
export function listar(
  query: ListarRecetasQuery,
): Promise<ListarRecetasResponse> {
  const params = new URLSearchParams({
    hospitalId: query.hospitalId,
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  if (query.estado) {
    params.set('estado', query.estado);
  }
  if (query.idPaciente) {
    params.set('idPaciente', query.idPaciente);
  }
  return apiFetch<ListarRecetasResponse>(`/recetas?${params.toString()}`);
}

/** `GET /recetas/:id`: detalle para la vista imprimible (gate `recetas.ver`). */
export function obtenerDetalle(id: string): Promise<RecetaDetalle> {
  return apiFetch<RecetaDetalle>(`/recetas/${id}`);
}

/**
 * Dispensación contra una receta (`POST /recetas/:id/dispensaciones`): exige el
 * permiso `recetas.dispensar` (roles FARMACEUTA, HOSPITAL_ADMIN o SUPER_ADMIN).
 */
export function dispensar(
  id: string,
  payload: DispensarRecetaRequest,
): Promise<DispensarRecetaResponse> {
  return apiFetch<DispensarRecetaResponse>(`/recetas/${id}/dispensaciones`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Emisión de una receta (`POST /recetas`, gate `recetas.emitir` + rol médico). */
export function crear(payload: CrearRecetaRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/recetas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
