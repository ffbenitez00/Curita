import { useMutation } from '@tanstack/react-query';
import { useCallback } from 'react';

import { mensajeDeError } from '@/lib/api-errors';
import { ApiError } from '@/lib/http';
import { leerImagenLote } from '@/services/ia.service';
import type { RespuestaImagenLote } from '@/types/ia';

/** Errores en los que no tiene sentido reintentar: se habilita la carga manual. */
const SIN_MODELO = new Set([
  'IA_CAPACIDAD_NO_DISPONIBLE',
  'IA_NO_CONFIGURADA',
  'IA_LIMITE_PROVEEDOR',
]);

/**
 * Feature aislada de lectura de imágenes: no consulta catálogo ni historial del
 * asistente y no guarda nada. Los campos son una propuesta que la farmacia debe
 * revisar; el alta la hace el formulario con `POST /lotes`.
 */
export function useImagenLoteIA(habilitado: boolean) {
  const mutation = useMutation<
    RespuestaImagenLote,
    Error,
    { archivo: File; hospitalId: string }
  >({
    mutationFn: ({ archivo, hospitalId }) =>
      leerImagenLote(archivo, hospitalId),
    retry: false,
  });
  const { mutate, reset, data, error, isPending } = mutation;
  const sinModelo = error instanceof ApiError && SIN_MODELO.has(error.code);

  const leer = useCallback(
    (archivo: File, hospitalId: string) => {
      if (!habilitado) return;
      reset();
      mutate({ archivo, hospitalId });
    },
    [habilitado, mutate, reset],
  );

  const limpiar = useCallback(() => reset(), [reset]);

  return {
    campos: habilitado ? (data?.campos ?? null) : null,
    sinModelo: habilitado && sinModelo,
    error: error
      ? (mensajeDeError(error) ?? 'No se pudo leer la imagen.')
      : null,
    isLoading: isPending,
    leer,
    limpiar,
  };
}
