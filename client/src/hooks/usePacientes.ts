import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import { crear, listar } from '@/services/paciente.service';
import type {
  CrearPacienteRequest,
  ListarPacientesQuery,
  ListarPacientesResponse,
  Paciente,
} from '@/types/paciente';

export const PACIENTES_KEY = 'pacientes';

export type PacientesResultado = {
  filas: Paciente[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
};

export function usePacientes(
  query: ListarPacientesQuery,
  opciones: { enabled?: boolean } = {},
) {
  const result = useQuery<ListarPacientesResponse, ApiError>({
    queryKey: [PACIENTES_KEY, query],
    queryFn: () => listar(query),
    enabled: opciones.enabled ?? true,
  });

  const total = result.data?.total ?? 0;
  const porPagina = query.porPagina || 1;

  return {
    data: {
      filas: result.data?.filas ?? [],
      total,
      pagina: query.pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina),
    } satisfies PacientesResultado,
    isPending: result.isPending,
    isError: result.isError,
    refetch: result.refetch,
  };
}

export function usePacientesMutations() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const crear_ = useMutation({
    mutationFn: (payload: CrearPacienteRequest) => crear(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Paciente dado de alta',
        description: 'Ya figura en el listado.',
      });
      return queryClient.invalidateQueries({ queryKey: [PACIENTES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo dar de alta el paciente', error));
    },
  });

  return { crear: crear_ };
}
