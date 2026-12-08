import { apiFetch } from '@/lib/http';
import type { AlcanceHistorial, HistorialPaciente } from '@/types/historial';

export type HistorialQuery = {
  /** Hospital de la vista activa: el server lo usa para el gate de recepción. */
  hospitalId?: string;
  alcance?: AlcanceHistorial;
};

function construirQuery(query: HistorialQuery): string {
  const params = new URLSearchParams();
  if (query.hospitalId) params.set('hospitalId', query.hospitalId);
  if (query.alcance) params.set('alcance', query.alcance);
  const texto = params.toString();
  return texto ? `?${texto}` : '';
}

/** Historial clínico general de un paciente para staff (`historial.ver`). */
export function obtenerHistorial(
  idPersona: string,
  query: HistorialQuery = {},
): Promise<HistorialPaciente> {
  return apiFetch<HistorialPaciente>(
    `/pacientes/${idPersona}/historial${construirQuery(query)}`,
  );
}

/** Historial del propio paciente, sin hospital ni gate de recepción. */
export function obtenerMiHistorial(): Promise<HistorialPaciente> {
  return apiFetch<HistorialPaciente>('/historial/mio');
}
