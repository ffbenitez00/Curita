import { apiFetch } from '@/lib/http';
import type {
  ActualizarPacienteRequest,
  CrearPacienteRequest,
  CrearPersonaRequest,
  DisponibilidadPaciente,
  ListarPacientesQuery,
  ListarPacientesResponse,
  Paciente,
} from '@/types/paciente';

/**
 * Listado global: `pacientes.ver`. `hospitalId` es opcional y filtra por los
 * pacientes con turnos en ese hospital (derivacion por turnos).
 */
export function listar(
  query: ListarPacientesQuery,
): Promise<ListarPacientesResponse> {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.obraSocial) params.set('obraSocial', query.obraSocial);
  if (query.hospitalId) params.set('hospitalId', query.hospitalId);
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  params.set('pagina', String(query.pagina));
  params.set('porPagina', String(query.porPagina));
  return apiFetch<ListarPacientesResponse>(`/pacientes?${params}`);
}

/** Ficha de un paciente puntual: `pacientes.ver`. */
export function obtener(idPersona: string): Promise<Paciente> {
  return apiFetch<Paciente>(`/pacientes/${idPersona}`);
}

/**
 * Ficha propia del portal: `pacientes.propio`. El servidor resuelve la persona
 * desde la sesión y no acepta un id del cliente.
 */
export function obtenerPropio(): Promise<Paciente> {
  return apiFetch<Paciente>('/pacientes/mio');
}

export function disponibilidad(
  numeroDocumento: string,
): Promise<DisponibilidadPaciente> {
  return apiFetch<DisponibilidadPaciente>(
    `/pacientes/disponibilidad?numeroDocumento=${encodeURIComponent(numeroDocumento)}`,
  );
}

/** Edicion de la ficha (sin documento): `pacientes.gestionar`. */
export function actualizar(
  idPersona: string,
  payload: ActualizarPacienteRequest,
): Promise<Paciente> {
  return apiFetch<Paciente>(`/pacientes/${idPersona}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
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

/**
 * Alta rapida de persona sin usuario (persona + paciente) desde recepcion:
 * `pacientes.crear`. Despues se la usa como `idPaciente` en `POST /turnos/manual`.
 */
export function crearPersona(
  payload: CrearPersonaRequest,
): Promise<{ idPersona: string }> {
  return apiFetch<{ idPersona: string }>('/personas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
