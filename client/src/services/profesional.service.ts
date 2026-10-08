import { apiFetch } from '@/lib/http';
import type {
  AsignarEspecialidadRequest,
  Especialidad,
  ListarProfesionalesQuery,
  ListarProfesionalesResponse,
} from '@/types/profesional';

/**
 * Listado global de profesionales activos. El server corre
 * `profesionales.ver`; no viaja `hospitalId` porque `GET /profesionales` no
 * tiene ámbito.
 */
export function listar(
  query: ListarProfesionalesQuery,
): Promise<ListarProfesionalesResponse> {
  const params = new URLSearchParams({ soloActivos: 'true' });
  if (query.idEspecialidad) params.set('idEspecialidad', query.idEspecialidad);
  params.set('pagina', String(query.pagina));
  params.set('porPagina', String(query.porPagina));
  return apiFetch<ListarProfesionalesResponse>(`/profesionales?${params}`);
}

/** Catálogo de especialidades: `profesionales.ver`. */
export function listarEspecialidades(): Promise<Especialidad[]> {
  return apiFetch<Especialidad[]>('/especialidades');
}

/** Asigna una especialidad a un médico: `POST /profesionales/:idPersona/especialidades`. */
export function asignarEspecialidad(
  idPersona: string,
  payload: AsignarEspecialidadRequest,
): Promise<{ idPersona: string; idEspecialidad: string; estado: string }> {
  return apiFetch(`/profesionales/${idPersona}/especialidades`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
