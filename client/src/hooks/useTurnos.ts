import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import type { ApiError } from '@/lib/http';
import { toastDeError } from '@/lib/toast-errores';
import {
  actualizarConsultorio as actualizarConsultorioRequest,
  asignarManual as asignarManualRequest,
  cancelarSolicitud as cancelarSolicitudRequest,
  crearConsultorio as crearConsultorioRequest,
  crearTanda,
  darDeBaja as darDeBajaRequest,
  listar,
  listarCatalogoTanda,
  listarConsultorios,
  listarSalaEspera,
  listarVisitas,
  marcarAusentes as marcarAusentesRequest,
  obtener,
  publicarTurnos as publicarTurnosRequest,
  registrarEstado,
  solicitar as solicitarRequest,
} from '@/services/turno.service';
import type {
  ActualizarConsultorioRequest,
  AsignarTurnoManualRequest,
  BajaTurnosRequest,
  CancelarSolicitudTurnoRequest,
  CatalogoTanda,
  Consultorio,
  CrearConsultorioRequest,
  CrearTandaRequest,
  CrearTandaResponse,
  ListarSalaEsperaQuery,
  ListarTurnosQuery,
  ListarTurnosResponse,
  ListarVisitasQuery,
  MarcarAusentesRequest,
  MarcarAusentesResponse,
  PublicarTurnosRequest,
  RegistrarEstadoTurnoRequest,
  SolicitarTurnoRequest,
  TurnoConEstado,
  Visita,
} from '@/types/turno';

export const TURNOS_KEY = 'turnos';
export const CONSULTORIOS_KEY = 'consultorios';
export const VISITAS_KEY = 'visitas';
export const CATALOGO_TANDA_KEY = 'turnos-catalogo-tanda';

function invalidarTurnos(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: [TURNOS_KEY] });
}

/**
 * Turnos del rango para el calendario y el portal. Sin fechas no consulta.
 * Sin hospital agrega todos los hospitales activos (PACIENTE global).
 */
export function useTurnos(
  query: ListarTurnosQuery,
  opciones: { enabled?: boolean; refetchInterval?: number } = {},
) {
  const habilitado =
    Boolean(query.fechaDesde && query.fechaHasta) && (opciones.enabled ?? true);

  const result = useQuery<ListarTurnosResponse, ApiError>({
    queryKey: [TURNOS_KEY, query],
    queryFn: () => listar(query),
    enabled: habilitado,
    refetchInterval: opciones.refetchInterval,
  });

  return {
    data: result.data ?? { filas: [], total: 0 },
    isPending: habilitado ? result.isPending : false,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}

/**
 * Sala de espera del médico. Refresca en segundo plano para que el ingreso de
 * un paciente recepcionado aparezca sin recargar la página.
 */
export function useSalaEspera(
  query: ListarSalaEsperaQuery,
  opciones: { enabled?: boolean; refetchInterval?: number } = {},
) {
  const enabled = Boolean(query.hospitalId) && (opciones.enabled ?? true);
  const result = useQuery<ListarTurnosResponse, ApiError>({
    queryKey: [TURNOS_KEY, 'sala-espera', query],
    queryFn: () => listarSalaEspera(query),
    enabled,
    refetchInterval: opciones.refetchInterval,
  });

  return {
    data: result.data ?? { filas: [], total: 0 },
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}

/** Detalle de un turno (comprobante y panel de recepcion). */
export function useTurnoDetalle(
  idTurno: string | null,
  hospitalId?: string,
  opciones: { refetchInterval?: number } = {},
) {
  const result = useQuery<TurnoConEstado, ApiError>({
    queryKey: [TURNOS_KEY, 'detalle', idTurno, hospitalId ?? null],
    queryFn: () => obtener(idTurno as string, hospitalId),
    enabled: Boolean(idTurno),
    refetchInterval: opciones.refetchInterval,
  });

  return {
    turno: result.data?.turno ?? null,
    estado: result.data?.estado ?? null,
    isPending: result.isPending,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}

/** Consultorios activos del hospital para asignar a los turnos. */
export function useConsultorios(
  hospitalId: string,
  opciones: { enabled?: boolean } = {},
): {
  consultorios: Consultorio[];
  isPending: boolean;
  isError: boolean;
  error: ApiError | null;
} {
  const enabled = Boolean(hospitalId) && (opciones.enabled ?? true);
  const result = useQuery<Consultorio[], ApiError>({
    queryKey: [CONSULTORIOS_KEY, hospitalId],
    queryFn: () => listarConsultorios(hospitalId),
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  return {
    consultorios: result.data ?? [],
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error ?? null,
  };
}

/**
 * Médicos y especialidades del hospital para programar tandas. Usa el endpoint
 * del módulo `turno` (`turnos.programar`), no los catálogos de usuarios ni de
 * profesionales.
 */
export function useCatalogoTanda(
  hospitalId: string,
  opciones: { enabled?: boolean } = {},
): {
  medicos: CatalogoTanda['medicos'];
  especialidades: CatalogoTanda['especialidades'];
  isPending: boolean;
  isError: boolean;
  error: ApiError | null;
} {
  const enabled = Boolean(hospitalId) && (opciones.enabled ?? true);
  const result = useQuery<CatalogoTanda, ApiError>({
    queryKey: [CATALOGO_TANDA_KEY, hospitalId],
    queryFn: () => listarCatalogoTanda(hospitalId),
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  return {
    medicos: result.data?.medicos ?? [],
    especialidades: result.data?.especialidades ?? [],
    isPending: enabled ? result.isPending : false,
    isError: result.isError,
    error: result.error ?? null,
  };
}

/** Programacion masiva de una tanda. Devuelve `{ creados, omitidos }`. */
export function useCrearTanda() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation<CrearTandaResponse, ApiError, CrearTandaRequest>({
    mutationFn: (payload) => crearTanda(payload),
    onSuccess: (data) => {
      const omitidos = data.omitidos.length;
      showToast({
        type: omitidos > 0 ? 'warning' : 'success',
        title: omitidos > 0 ? 'Tanda con omitidos' : 'Tanda programada',
        description: `${data.creados} turno${data.creados === 1 ? '' : 's'} creado${
          data.creados === 1 ? '' : 's'
        }${omitidos > 0 ? ` · ${omitidos} omitido${omitidos === 1 ? '' : 's'}` : ''}.`,
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo programar la tanda', error));
    },
  });
}

/** Reasigna (o quita) el consultorio de un turno habilitado. */
export function useActualizarConsultorio() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation<
    { actualizado: true },
    ApiError,
    { id: string; payload: ActualizarConsultorioRequest }
  >({
    mutationFn: ({ id, payload }) => actualizarConsultorioRequest(id, payload),
    onSuccess: (_data, variables) => {
      showToast({
        type: 'success',
        title: 'Consultorio actualizado',
        description: variables.payload.idConsultorio
          ? 'El turno quedó asignado al consultorio elegido.'
          : 'El turno quedó sin consultorio.',
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo actualizar el consultorio', error));
    },
  });
}

/** Baja multiple de turnos disponibles o solicitados. */
export function useDarDeBajaTurnos() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: BajaTurnosRequest) => darDeBajaRequest(payload),
    onSuccess: (data) => {
      const omitidos = data.omitidos.length;
      showToast({
        type: omitidos > 0 ? 'warning' : 'success',
        title: omitidos > 0 ? 'Bajas con omitidos' : 'Turnos dados de baja',
        description: `${data.dadosDeBaja.length} turno${
          data.dadosDeBaja.length === 1 ? '' : 's'
        } dado${data.dadosDeBaja.length === 1 ? '' : 's'} de baja${
          omitidos > 0
            ? ` · ${omitidos} omitido${omitidos === 1 ? '' : 's'}`
            : ''
        }.`,
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudieron dar de baja los turnos', error));
    },
  });
}

/**
 * Publicacion multiple: solo los turnos que siguen inactivos pasan a
 * disponible. El server omite tomados, atendidos y dados de baja.
 */
export function usePublicarTurnos() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: PublicarTurnosRequest) =>
      publicarTurnosRequest(payload),
    onSuccess: (data) => {
      const omitidos = data.omitidos.length;
      showToast({
        type: omitidos > 0 ? 'warning' : 'success',
        title: omitidos > 0 ? 'Publicación con omitidos' : 'Turnos publicados',
        description: `${data.publicados.length} turno${
          data.publicados.length === 1 ? '' : 's'
        } publicado${data.publicados.length === 1 ? '' : 's'}${
          omitidos > 0
            ? ` · ${omitidos} omitido${omitidos === 1 ? '' : 's'}`
            : ''
        }.`,
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudieron publicar los turnos', error));
    },
  });
}

/**
 * Cierre masivo por ausencia desde recepción. Solo los turnos `solicitado` que
 * ya superaron la tolerancia pasan a `ausente`; el server devuelve cuáles
 * cambiaron para refrescar los listados.
 */
export function useMarcarAusentes() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation<MarcarAusentesResponse, ApiError, MarcarAusentesRequest>({
    mutationFn: (payload) => marcarAusentesRequest(payload),
    onSuccess: (data) => {
      if (data.actualizados.length === 0) {
        showToast({
          type: 'warning',
          title: 'Sin ausencias para marcar',
          description:
            'No quedan turnos solicitados fuera de tolerancia en la fecha.',
        });
      } else {
        const cantidad = data.actualizados.length;
        showToast({
          type: 'success',
          title: 'Ausencias registradas',
          description: `${cantidad} turno${cantidad === 1 ? '' : 's'} pasó a «Ausente».`,
        });
      }
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudieron marcar las ausencias', error));
    },
  });
}

/** Alta de consultorio del hospital; refresca el catalogo de consultorios. */
export function useCrearConsultorio() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: CrearConsultorioRequest) =>
      crearConsultorioRequest(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Consultorio creado',
        description: 'Ya está disponible para asignar turnos.',
      });
      return queryClient.invalidateQueries({
        queryKey: [CONSULTORIOS_KEY],
      });
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo crear el consultorio', error));
    },
  });
}

/** Cambio de estado del turno (recepcion y atencion). */
export function useRegistrarEstadoTurno() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: RegistrarEstadoTurnoRequest;
    }) => registrarEstado(id, payload),
    onSuccess: (_data, variables) => {
      showToast({
        type: 'success',
        title: 'Estado del turno actualizado',
        description: `El turno pasó a "${variables.payload.estado}".`,
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo cambiar el estado del turno', error));
    },
  });
}

/** Asignacion manual de un turno libre a un paciente (recepcion). */
export function useAsignarTurnoManual() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (payload: AsignarTurnoManualRequest) =>
      asignarManualRequest(payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Turno asignado',
        description: 'El turno quedó reservado para el paciente.',
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo asignar el turno', error));
    },
  });
}

/** Reserva del portal del paciente sobre un turno disponible. */
export function useSolicitarTurno() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: SolicitarTurnoRequest;
    }) => solicitarRequest(id, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Turno solicitado',
        description: 'Ya podés verlo en "Mis turnos".',
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo solicitar el turno', error));
    },
  });
}

/** El paciente cancela su solicitud y el turno vuelve a quedar disponible. */
export function useCancelarTurnoSolicitud() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: CancelarSolicitudTurnoRequest;
    }) => cancelarSolicitudRequest(id, payload),
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Solicitud cancelada',
        description: 'El turno volvió a quedar disponible para otro paciente.',
      });
      return invalidarTurnos(queryClient);
    },
    onError: (error) => {
      showToast(toastDeError('No se pudo cancelar la solicitud', error));
    },
  });
}

/**
 * Historico operativo de visitas (`GET /visitas`). Sin paciente ni turno no
 * consulta: el server exige al menos un criterio.
 */
export function useVisitas(
  query: ListarVisitasQuery,
  opciones: { enabled?: boolean } = {},
) {
  const habilitado =
    Boolean(query.idPaciente || query.idTurno) && (opciones.enabled ?? true);

  const result = useQuery<Visita[], ApiError>({
    queryKey: [VISITAS_KEY, query],
    queryFn: () => listarVisitas(query),
    enabled: habilitado,
  });

  return {
    visitas: result.data ?? [],
    isPending: result.isPending,
    isError: result.isError,
    refetch: result.refetch,
  };
}
