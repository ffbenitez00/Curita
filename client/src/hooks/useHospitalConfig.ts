import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { mensajeDeError } from '@/lib/api-errors';
import type { ApiError } from '@/lib/http';
import {
  actualizarConfiguracion,
  obtenerConfiguracion,
} from '@/services/hospital.service';

export const CONFIG_HOSPITAL_KEY = 'hospital-config';

const STALE_TIME = 60 * 1000;

/** La tolerancia del hospital activo; `null` apaga la consulta. */
export function useConfiguracionHospital(idHospital: string | null) {
  const query = useQuery({
    queryKey: [CONFIG_HOSPITAL_KEY, idHospital],
    queryFn: () => obtenerConfiguracion(idHospital as string),
    enabled: idHospital !== null,
    staleTime: STALE_TIME,
  });

  return {
    configuracion: query.data ?? null,
    isPending: idHospital !== null && query.isPending,
    isError: query.isError,
  };
}

export function useActualizarConfiguracionHospital() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      idHospital,
      minutosTolerancia,
    }: {
      idHospital: string;
      minutosTolerancia: number;
    }) => actualizarConfiguracion(idHospital, { minutosTolerancia }),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Tolerancia actualizada',
        description: 'La tolerancia del turno quedó guardada.',
      });
      return queryClient.invalidateQueries({ queryKey: [CONFIG_HOSPITAL_KEY] });
    },
    onError: (error: ApiError) => {
      showToast({
        type: 'error',
        title: 'No se pudo guardar',
        description: mensajeDeError(error),
      });
    },
  });
}
