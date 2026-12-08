import { apiDownload, apiFetch } from '@/lib/http';
import type {
  ActualizarEstudioRequest,
  CondicionEstudio,
  CondicionPaciente,
  CrearEstudioRequest,
  EstadoEstudioActual,
  EstudioDetalle,
  ListarEstudiosQuery,
  ListarEstudiosResponse,
  RegistrarEstadoEstudioRequest,
} from '@/types/estudio';

/** Listado de estudios: `estudios.ver`. El alcance del paciente lo fija el server. */
export function listar(
  query: ListarEstudiosQuery,
): Promise<ListarEstudiosResponse> {
  const params = new URLSearchParams({
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  if (query.idPaciente) params.set('idPaciente', query.idPaciente);
  if (query.idHospital) params.set('idHospital', query.idHospital);
  if (query.estado) params.set('estado', query.estado);
  if (query.numeroDocumento !== undefined) {
    params.set('numeroDocumento', String(query.numeroDocumento));
  }
  if (query.q) params.set('q', query.q);
  if (query.idCondicion) params.set('idCondicion', query.idCondicion);
  if (query.fechaDesde) params.set('fechaDesde', query.fechaDesde);
  if (query.fechaHasta) params.set('fechaHasta', query.fechaHasta);
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  return apiFetch<ListarEstudiosResponse>(`/estudios?${params}`);
}

/** Catálogo activo para el formulario del paciente. */
export function listarCondicionesCatalogo(): Promise<CondicionEstudio[]> {
  return apiFetch<CondicionEstudio[]>('/estudios/condiciones');
}

function crearFormData(payload: CrearEstudioRequest): FormData {
  const data = new FormData();
  data.append('descripcion', payload.descripcion);
  if (payload.idPaciente) data.append('idPaciente', payload.idPaciente);
  if (payload.fechaEstudio) data.append('fechaEstudio', payload.fechaEstudio);
  if (payload.observaciones) {
    data.append('observaciones', payload.observaciones);
  }
  data.append('idCondiciones', JSON.stringify(payload.idCondiciones));
  for (const archivo of payload.archivos) {
    data.append('archivos', archivo);
  }
  return data;
}

/** Alta multipart del estudio con sus archivos: `estudios.subir`. */
export function crear(payload: CrearEstudioRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/estudios', {
    method: 'POST',
    body: crearFormData(payload),
  });
}

/** Edición multipart: solo mientras el estudio está pendiente. */
export function actualizar(
  idEstudio: string,
  payload: ActualizarEstudioRequest,
): Promise<EstudioDetalle> {
  const data = new FormData();
  if (payload.descripcion !== undefined) {
    data.append('descripcion', payload.descripcion);
  }
  if (payload.fechaEstudio !== undefined) {
    data.append('fechaEstudio', payload.fechaEstudio ?? '');
  }
  if (payload.observaciones !== undefined) {
    data.append('observaciones', payload.observaciones ?? '');
  }
  if (payload.idCondiciones !== undefined) {
    data.append('idCondiciones', JSON.stringify(payload.idCondiciones));
  }
  if (payload.idsAdjuntosEliminar?.length) {
    data.append(
      'idsAdjuntosEliminar',
      JSON.stringify(payload.idsAdjuntosEliminar),
    );
  }
  for (const archivo of payload.archivos ?? []) {
    data.append('archivos', archivo);
  }
  return apiFetch<EstudioDetalle>(`/estudios/${idEstudio}`, {
    method: 'PATCH',
    body: data,
  });
}

/** Detalle con condiciones, archivos e historial: `estudios.ver`. */
export function obtener(idEstudio: string): Promise<EstudioDetalle> {
  return apiFetch<EstudioDetalle>(`/estudios/${idEstudio}`);
}

/** Descarga privada, autenticada por la vista activa. */
export function descargarAdjunto(
  idEstudio: string,
  idAdjunto: string,
): Promise<Blob> {
  return apiDownload(`/estudios/${idEstudio}/adjuntos/${idAdjunto}`);
}

/** Baja lógica: solo el paciente dueño y solo mientras está pendiente. */
export function eliminar(idEstudio: string): Promise<void> {
  return apiFetch<void>(`/estudios/${idEstudio}`, { method: 'DELETE' });
}

/** Mueve el estado del estudio (verificar): `estudios.verificar`. */
export function registrarEstado(
  idEstudio: string,
  payload: RegistrarEstadoEstudioRequest,
): Promise<EstadoEstudioActual> {
  return apiFetch<EstadoEstudioActual>(`/estudios/${idEstudio}/estados`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Estado vigente del estudio: `estudios.ver`. */
export function obtenerEstado(idEstudio: string): Promise<EstadoEstudioActual> {
  return apiFetch<EstadoEstudioActual>(`/estudios/${idEstudio}/estado`);
}

/**
 * Condiciones derivadas de los estudios aceptados: `pacientes.ver`. Es una
 * lectura de la ficha, sin gate de hospital ni de recepcion.
 */
export function listarCondiciones(
  idPersona: string,
): Promise<{ condiciones: CondicionPaciente[] }> {
  return apiFetch<{ condiciones: CondicionPaciente[] }>(
    `/pacientes/${idPersona}/condiciones`,
  );
}
