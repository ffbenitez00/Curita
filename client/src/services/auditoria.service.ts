import { apiFetch } from '@/lib/http';
import type {
  EventoAuditoria,
  ListarAuditoriaQuery,
  ListarAuditoriaResponse,
} from '@/types/auditoria';

/** Bitácora: el server fuerza el alcance por hospital para staff no global. */
export function listar(
  query: ListarAuditoriaQuery,
): Promise<ListarAuditoriaResponse> {
  const params = new URLSearchParams({
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  if (query.idHospital) params.set('idHospital', query.idHospital);
  if (query.idUsuario) params.set('idUsuario', query.idUsuario);
  if (query.modulo) params.set('modulo', query.modulo);
  if (query.accion) params.set('accion', query.accion);
  if (query.entidad) params.set('entidad', query.entidad);
  if (query.idEntidad) params.set('idEntidad', query.idEntidad);
  if (query.q) params.set('q', query.q);
  if (query.fechaDesde) params.set('fechaDesde', query.fechaDesde);
  if (query.fechaHasta) params.set('fechaHasta', query.fechaHasta);
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  return apiFetch<ListarAuditoriaResponse>(`/auditoria?${params}`);
}

export function obtener(id: string): Promise<EventoAuditoria> {
  return apiFetch<EventoAuditoria>(`/auditoria/${id}`);
}
