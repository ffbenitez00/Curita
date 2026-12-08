import { useMutation } from '@tanstack/react-query';
import { useCallback } from 'react';

import { mensajeDeError } from '@/lib/api-errors';
import { ApiError } from '@/lib/http';
import { resumirHistorial } from '@/services/ia.service';
import type { RespuestaResumen } from '@/types/ia';

/** Sin modelo no tiene sentido reintentar: el historial sigue disponible. */
const SIN_MODELO = new Set([
  'IA_CAPACIDAD_NO_DISPONIBLE',
  'IA_NO_CONFIGURADA',
  'IA_LIMITE_PROVEEDOR',
]);

/**
 * Feature aislada de resumen clínico: no comparte historial con el asistente ni
 * modifica el historial del paciente. El servidor vuelve a leer los datos y
 * aplica el gate de recepción; acá solo se guarda el resultado para mostrarlo.
 */
export function useResumenIA(habilitado: boolean, pacienteId: string | null) {
  const mutation = useMutation<
    RespuestaResumen,
    Error,
    { pacienteId: string; hospitalId?: string }
  >({
    mutationFn: ({ pacienteId: id, hospitalId }) =>
      resumirHistorial({ pacienteId: id, hospitalId }),
    retry: false,
  });
  const { mutate, reset, data, error, isPending, variables } = mutation;
  const sinModelo = error instanceof ApiError && SIN_MODELO.has(error.code);

  const generar = useCallback(
    (hospitalId?: string) => {
      if (!habilitado || !pacienteId) return;
      reset();
      mutate({ pacienteId, hospitalId });
    },
    [habilitado, pacienteId, mutate, reset],
  );

  const limpiar = useCallback(() => reset(), [reset]);

  // Si el turno cambia antes de que termine la petición, el resultado anterior
  // no debe mostrarse sobre el historial del paciente nuevo.
  const corresponde =
    Boolean(pacienteId) && variables?.pacienteId === pacienteId;

  return {
    categorias: habilitado && corresponde ? (data?.categorias ?? null) : null,
    sinModelo: habilitado && corresponde && sinModelo,
    error:
      habilitado && corresponde && error
        ? (mensajeDeError(error) ?? 'No se pudo generar el resumen.')
        : null,
    isLoading: habilitado && corresponde && isPending,
    generar,
    limpiar,
  };
}
