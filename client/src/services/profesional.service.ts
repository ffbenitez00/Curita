import { apiFetch } from '@/lib/http';
import type {
  AsignarEspecialidadRequest,
  CrearProfesionalRequest,
  DisponibilidadProfesional,
  Especialidad,
  ListarProfesionalesQuery,
  ListarProfesionalesResponse,
} from '@/types/profesional';

/** Listado de profesionales: `profesionales.ver`. */
export function listarProfesionales(
  query: ListarProfesionalesQuery = {},
): Promise<ListarProfesionalesResponse> {
  const params = new URLSearchParams();
  if (query.idEspecialidad) params.set('idEspecialidad', query.idEspecialidad);
  if (query.idHospital) params.set('idHospital', query.idHospital);
  if (query.soloActivos === false) params.set('soloActivos', 'false');
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  params.set('pagina', String(query.pagina ?? 1));
  params.set('porPagina', String(query.porPagina ?? 20));

  return apiFetch<ListarProfesionalesResponse>(
    `/profesionales?${params.toString()}`,
  );
}

export function disponibilidad(
  numeroDocumento: string,
  idHospital?: string,
): Promise<DisponibilidadProfesional> {
  const params = new URLSearchParams({ numeroDocumento });
  if (idHospital) params.set('idHospital', idHospital);
  return apiFetch<DisponibilidadProfesional>(
    `/profesionales/disponibilidad?${params.toString()}`,
  );
}

export function crearProfesional(
  payload: CrearProfesionalRequest,
): Promise<{ idPersona: string; idUsuario?: string }> {
  return apiFetch('/profesionales', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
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

/** Da de baja una especialidad: `DELETE /profesionales/:id/especialidades/:id`. */
export function quitarEspecialidad(
  idPersona: string,
  idEspecialidad: string,
  idHospital?: string,
): Promise<{ idPersona: string; idEspecialidad: string; estado: string }> {
  const params = new URLSearchParams();
  if (idHospital) params.set('idHospital', idHospital);
  const sufijo = params.size ? `?${params.toString()}` : '';
  return apiFetch(
    `/profesionales/${idPersona}/especialidades/${idEspecialidad}${sufijo}`,
    { method: 'DELETE' },
  );
}
