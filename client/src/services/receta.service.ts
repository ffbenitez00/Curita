import { apiFetch } from '@/lib/http';
import type {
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
  return apiFetch<ListarRecetasResponse>(`/recetas?${params.toString()}`);
}

/** `GET /recetas/:id`: detalle para la vista imprimible (gate `recetas.ver`). */
export function obtenerDetalle(id: string): Promise<RecetaDetalle> {
  return apiFetch<RecetaDetalle>(`/recetas/${id}`);
}
