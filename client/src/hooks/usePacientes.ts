import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  actualizar,
  crear,
  crearPersona,
  disponibilidad,
  listar,
  obtener,
  obtenerPropio,
} from '@/services/paciente.service';
import type {
  ActualizarPacienteRequest,
  CrearPacienteRequest,
  CrearPersonaRequest,
  DisponibilidadPaciente,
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
  const enabled = opciones.enabled ?? true;
  const result = useQuery<ListarPacientesResponse, ApiError>({
    queryKey: [PACIENTES_KEY, query],
    queryFn: () => listar(query),
    enabled,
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
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}

/**
 * Ficha de un paciente puntual: `GET /pacientes/:idPersona` (`pacientes.ver`).
 * Con `propio` usa `GET /pacientes/mio` (`pacientes.propio`): el portal no
 * necesita ni puede leer el catálogo global.
 */
export function usePaciente(
  idPersona: string | null,
  opciones: { propio?: boolean } = {},
) {
  const propio = opciones.propio ?? false;
  return useQuery<Paciente, ApiError>({
    queryKey: propio
      ? [PACIENTES_KEY, 'propio']
      : [PACIENTES_KEY, 'detalle', idPersona],
    queryFn: () => (propio ? obtenerPropio() : obtener(idPersona as string)),
    enabled: propio || Boolean(idPersona),
  });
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

/**
 * Chequeo DNI-primero del alta administrativa. Define si hay que crear la
 * persona, vincular una ficha existente o avisar que ya es paciente.
 */
export function useDisponibilidadPaciente() {
  return useMutation<DisponibilidadPaciente, ApiError, string>({
    mutationFn: (numeroDocumento: string) => disponibilidad(numeroDocumento),
  });
}

/** Edicion de la ficha del paciente: `PATCH /pacientes/:idPersona`. */
export function useActualizarPaciente() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      idPersona,
      payload,
    }: {
      idPersona: string;
      payload: ActualizarPacienteRequest;
    }) => actualizar(idPersona, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Paciente actualizado',
        description: 'La ficha quedó guardada.',
      });
      return queryClient.invalidateQueries({ queryKey: [PACIENTES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo actualizar el paciente', error));
    },
  });
}

/**
 * Alta rapida de persona sin usuario desde recepcion (`POST /personas`).
 * Devuelve el `idPersona` con el que se asigna el turno manual. No crea cuenta:
 * la persona queda registrada como paciente para el onboarding posterior.
 */
export function useCrearPersona() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: CrearPersonaRequest) => crearPersona(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Persona registrada',
        description: 'Ya podés asignarle el turno.',
      });
      return queryClient.invalidateQueries({ queryKey: [PACIENTES_KEY] });
    },
    onError: (error: ApiError) => {
      showToast(toastDeError('No se pudo registrar la persona', error));
    },
  });
}
