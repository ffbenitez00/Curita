import { apiFetch } from '@/lib/http';
import type {
  ActualizarConsultorioRequest,
  AsignarTurnoManualRequest,
  BajaTurnosRequest,
  BajaTurnosResponse,
  CancelarSolicitudTurnoRequest,
  CatalogoTanda,
  Consultorio,
  CrearConsultorioRequest,
  CrearTandaRequest,
  CrearTandaResponse,
  CrearTurnoRequest,
  EstadoTurnoActual,
  ListarSalaEsperaQuery,
  ListarTurnosQuery,
  ListarTurnosResponse,
  ListarVisitasQuery,
  MarcarAusentesRequest,
  MarcarAusentesResponse,
  PublicarTurnosRequest,
  PublicarTurnosResponse,
  RegistrarEstadoTurnoRequest,
  RegistrarVisitaRequest,
  SolicitarTurnoRequest,
  TurnoConEstado,
  Visita,
} from '@/types/turno';

/**
 * El hospital activo viaja en el query para las lecturas y en el body para las
 * escrituras, igual que en el resto de los modulos. Las escrituras lo llevan
 * adentro del payload (`CrearTandaRequest.hospitalId`, ...).
 *
 * Sin `hospitalId` (portal del paciente global) el server resuelve el alcance
 * por fila y agrega todos los hospitales activos.
 */
function scope(
  hospitalId: string | undefined,
  params: Record<string, string> = {},
): string {
  const busqueda = new URLSearchParams(params);
  if (hospitalId) busqueda.set('hospitalId', hospitalId);
  return busqueda.toString();
}

/** Listado por rango de fechas: `turnos.ver` (con alcance propio o del hospital). */
export function listar(
  query: ListarTurnosQuery,
): Promise<ListarTurnosResponse> {
  const {
    hospitalId,
    fechaDesde,
    fechaHasta,
    idPersona,
    idEspecialidad,
    idConsultorio,
    estado,
    numeroDocumento,
    orden,
    direccion,
    pagina = 1,
    porPagina = 100,
  } = query;

  const params: Record<string, string> = {
    fechaDesde,
    fechaHasta,
    pagina: String(pagina),
    porPagina: String(porPagina),
  };
  if (idPersona) params.idPersona = idPersona;
  if (idEspecialidad) params.idEspecialidad = idEspecialidad;
  if (idConsultorio) params.idConsultorio = idConsultorio;
  if (estado) params.estado = estado;
  if (numeroDocumento !== undefined) {
    params.numeroDocumento = String(numeroDocumento);
  }
  if (orden) params.orden = orden;
  if (direccion) params.direccion = direccion;

  return apiFetch<ListarTurnosResponse>(`/turnos?${scope(hospitalId, params)}`);
}

/**
 * Sala de espera del médico: sus turnos propios del día en `en_espera` y
 * `en_atencion` (`turnos.atender`).
 */
export function listarSalaEspera(
  query: ListarSalaEsperaQuery,
): Promise<ListarTurnosResponse> {
  const params: Record<string, string> = {};
  if (query.fecha) params.fecha = query.fecha;
  return apiFetch<ListarTurnosResponse>(
    `/turnos/sala-espera?${scope(query.hospitalId, params)}`,
  );
}

/**
 * Médicos y especialidades para programar una tanda: `turnos.programar`.
 * No depende de `usuarios.ver` ni de `profesionales.ver`.
 */
export function listarCatalogoTanda(
  hospitalId?: string,
): Promise<CatalogoTanda> {
  return apiFetch<CatalogoTanda>(`/turnos/catalogo-tanda?${scope(hospitalId)}`);
}

/** Detalle para el calendario y el comprobante: `turnos.ver`. */
export function obtener(
  idTurno: string,
  hospitalId?: string,
): Promise<TurnoConEstado> {
  const params = scope(hospitalId);
  return apiFetch<TurnoConEstado>(
    `/turnos/${idTurno}${params ? `?${params}` : ''}`,
  );
}

/** Alta individual: `turnos.programar`. */
export function crear(payload: CrearTurnoRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/turnos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Programacion masiva por dias y franja: `turnos.programar`. */
export function crearTanda(
  payload: CrearTandaRequest,
): Promise<CrearTandaResponse> {
  return apiFetch<CrearTandaResponse>('/turnos/tandas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Reasignacion del consultorio de un turno habilitado: `turnos.gestionar`. */
export function actualizarConsultorio(
  idTurno: string,
  payload: ActualizarConsultorioRequest,
): Promise<{ actualizado: true }> {
  return apiFetch<{ actualizado: true }>(`/turnos/${idTurno}/consultorio`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Baja multiple de turnos habilitados: `turnos.gestionar`. */
export function darDeBaja(
  payload: BajaTurnosRequest,
): Promise<BajaTurnosResponse> {
  return apiFetch<BajaTurnosResponse>('/turnos/bajas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Publicacion multiple de turnos inactivos: `turnos.gestionar`. */
export function publicarTurnos(
  payload: PublicarTurnosRequest,
): Promise<PublicarTurnosResponse> {
  return apiFetch<PublicarTurnosResponse>('/turnos/publicar', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Cierre masivo por ausencia desde recepción: `turnos.recepcionar`. El server
 * solo marca los turnos `solicitado` de la fecha que ya superaron la
 * tolerancia del hospital.
 */
export function marcarAusentes(
  payload: MarcarAusentesRequest,
): Promise<MarcarAusentesResponse> {
  return apiFetch<MarcarAusentesResponse>('/turnos/ausentes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Consultorios activos del hospital: `turnos.ver`. */
export function listarConsultorios(hospitalId: string): Promise<Consultorio[]> {
  return apiFetch<Consultorio[]>(`/consultorios?${scope(hospitalId)}`);
}

/** Alta de consultorio: administracion del hospital. */
export function crearConsultorio(
  payload: CrearConsultorioRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/consultorios', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Cambio de estado del turno: el permiso depende del estado destino. */
export function registrarEstado(
  idTurno: string,
  payload: RegistrarEstadoTurnoRequest,
): Promise<EstadoTurnoActual> {
  return apiFetch<EstadoTurnoActual>(`/turnos/${idTurno}/estados`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Registro de la visita clinica de un turno atendido: `turnos.atender`. */
export function registrarVisita(
  idTurno: string,
  payload: RegistrarVisitaRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/turnos/${idTurno}/visitas`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Asignacion manual desde recepcion: `turnos.asignar`. */
export function asignarManual(
  payload: AsignarTurnoManualRequest,
): Promise<EstadoTurnoActual> {
  return apiFetch<EstadoTurnoActual>('/turnos/manual', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Reserva del portal del paciente: `turnos.solicitar`. */
export function solicitar(
  idTurno: string,
  payload: SolicitarTurnoRequest,
): Promise<EstadoTurnoActual> {
  return apiFetch<EstadoTurnoActual>(`/turnos/${idTurno}/solicitar`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** El paciente cancela su solicitud; el turno vuelve a `disponible`: `turnos.cancelar`. */
export function cancelarSolicitud(
  idTurno: string,
  payload: CancelarSolicitudTurnoRequest,
): Promise<EstadoTurnoActual> {
  return apiFetch<EstadoTurnoActual>(`/turnos/${idTurno}/cancelar`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Historico operativo de visitas por paciente o por turno: `atenciones.ver`. */
export function listarVisitas(query: ListarVisitasQuery): Promise<Visita[]> {
  const params = new URLSearchParams();
  if (query.idPaciente) params.set('idPaciente', query.idPaciente);
  if (query.idTurno) params.set('idTurno', query.idTurno);
  if (query.limite) params.set('limite', String(query.limite));
  return apiFetch<Visita[]>(`/visitas?${params.toString()}`);
}
