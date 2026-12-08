import { useQuery } from '@tanstack/react-query';

import type { ApiError } from '@/lib/http';
import {
  obtenerHistorial,
  obtenerMiHistorial,
} from '@/services/historial.service';
import type { AlcanceHistorial, HistorialPaciente } from '@/types/historial';

export const HISTORIAL_KEY = 'historial';

/**
 * Historial de un paciente para staff. La query incluye hospital y alcance:
 * el server es la autoridad del gate y del filtro clínico.
 */
export function useHistorial(
  idPersona: string | null,
  alcance: AlcanceHistorial,
  hospitalId?: string,
  opciones: { enabled?: boolean } = {},
) {
  const enabled = Boolean(idPersona) && (opciones.enabled ?? true);
  return useQuery<HistorialPaciente, ApiError>({
    queryKey: [HISTORIAL_KEY, idPersona, alcance, hospitalId ?? null],
    queryFn: () =>
      obtenerHistorial(idPersona as string, { alcance, hospitalId }),
    enabled,
  });
}

/** Historial del propio paciente (`GET /historial/mio`). */
export function useMiHistorial(opciones: { enabled?: boolean } = {}) {
  const enabled = opciones.enabled ?? true;
  return useQuery<HistorialPaciente, ApiError>({
    queryKey: [HISTORIAL_KEY, 'mio'],
    queryFn: obtenerMiHistorial,
    enabled,
  });
}
