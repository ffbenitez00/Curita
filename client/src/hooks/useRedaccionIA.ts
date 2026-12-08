import { useMutation } from '@tanstack/react-query';
import { useCallback } from 'react';

import { mensajeDeError } from '@/lib/api-errors';
import { redactarObservacion } from '@/services/ia.service';
import type { RespuestaRedaccion } from '@/types/ia';

/**
 * Feature aislada de redacción: no consulta el catálogo del asistente ni
 * comparte su historial. El botón solo se habilita con la preferencia local;
 * el servidor además exige el permiso `turnos.atender`.
 */
export function useRedaccionIA(habilitado: boolean) {
  const mutation = useMutation<RespuestaRedaccion, Error, string>({
    mutationFn: (observacion) => redactarObservacion({ observacion }),
    retry: false,
  });
  const { mutate, reset, data, error, isPending } = mutation;

  const redactar = useCallback(
    (observacion: string) => {
      if (!habilitado || observacion.trim().length < 3) return;
      reset();
      mutate(observacion);
    },
    [habilitado, mutate, reset],
  );

  const limpiar = useCallback(() => reset(), [reset]);

  return {
    propuesta: habilitado ? (data?.propuesta ?? null) : null,
    error: error
      ? (mensajeDeError(error) ?? 'No se pudo generar la propuesta.')
      : null,
    isLoading: isPending,
    redactar,
    limpiar,
  };
}
