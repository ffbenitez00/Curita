import { apiFetch } from '@/lib/http';
import type {
  CrearPacienteRequest,
  ListarPacientesQuery,
  ListarPacientesResponse,
  Paciente,
} from '@/types/paciente';

/** Listado global: `pacientes.ver`. No viaja `hospitalId` (ficha sin ámbito). */
export function listar(
  query: ListarPacientesQuery,
): Promise<ListarPacientesResponse> {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.obraSocial) params.set('obraSocial', query.obraSocial);
  params.set('pagina', String(query.pagina));
  params.set('porPagina', String(query.porPagina));
  return apiFetch<ListarPacientesResponse>(`/pacientes?${params}`);
}

/** Ficha de un paciente puntual: `pacientes.ver`. */
export function obtener(idPersona: string): Promise<Paciente> {
  return apiFetch<Paciente>(`/pacientes/${idPersona}`);
}

/** Alta de paciente (persona + paciente en una tx): `pacientes.gestionar`. */
export function crear(
  payload: CrearPacienteRequest,
): Promise<{ idPersona: string }> {
  return apiFetch<{ idPersona: string }>('/pacientes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
