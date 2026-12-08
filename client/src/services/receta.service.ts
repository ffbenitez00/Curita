import { apiFetch } from '@/lib/http';
import type {
  ActualizarRecetaRequest,
  AlertasReceta,
  AlertasRecetaQuery,
  CrearRecetaRequest,
  CrearRecetasLoteRequest,
  CrearRecetasLoteResponse,
  DispensarRecetaRequest,
  DispensarRecetaResponse,
  ListarMisEmisionesQuery,
  ListarMisRecetasQuery,
  ListarRecetasQuery,
  ListarRecetasResponse,
  RecetaDetalle,
} from '@/types/receta';

/** `GET /recetas`: el listado tiene ámbito de hospital (gate `recetas.ver`). */
export function listar(
  query: ListarRecetasQuery,
): Promise<ListarRecetasResponse> {
  const params = new URLSearchParams({
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  if (query.hospitalId) params.set('hospitalId', query.hospitalId);
  if (query.q) params.set('q', query.q);
  if (query.estado) {
    params.set('estado', query.estado);
  }
  if (query.idPaciente) {
    params.set('idPaciente', query.idPaciente);
  }
  if (query.soloVigentes) {
    params.set('soloVigentes', 'true');
  }
  if (query.paginarPorPaciente) {
    params.set('paginarPorPaciente', 'true');
  }
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  return apiFetch<ListarRecetasResponse>(`/recetas?${params.toString()}`);
}

/**
 * `GET /recetas/mias`: portal del paciente, sus recetas de todos los
 * hospitales (gate `recetas.ver`).
 */
export function listarMias(
  query: ListarMisRecetasQuery,
): Promise<ListarRecetasResponse> {
  const params = new URLSearchParams({
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  if (query.estado) params.set('estado', query.estado);
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  return apiFetch<ListarRecetasResponse>(`/recetas/mias?${params.toString()}`);
}

/**
 * `GET /recetas/emitidas`: recetas firmadas por el médico de la sesión (o por el
 * `idPersona` elegido por un rol con `recetas.ver_todos`), con filtro opcional
 * por hospital.
 */
export function listarEmitidas(
  query: ListarMisEmisionesQuery,
): Promise<ListarRecetasResponse> {
  const params = new URLSearchParams({
    pagina: String(query.pagina),
    porPagina: String(query.porPagina),
  });
  if (query.hospitalId) params.set('hospitalId', query.hospitalId);
  if (query.idPersona) params.set('idPersona', query.idPersona);
  if (query.q) params.set('q', query.q);
  if (query.estado) params.set('estado', query.estado);
  if (query.orden) params.set('orden', query.orden);
  if (query.direccion) params.set('direccion', query.direccion);
  return apiFetch<ListarRecetasResponse>(
    `/recetas/emitidas?${params.toString()}`,
  );
}

/**
 * `GET /recetas/alertas`: contraindicaciones por condición vigente e
 * interacciones con recetas activas del paciente (gate `recetas.emitir`).
 */
export function obtenerAlertas(
  query: AlertasRecetaQuery,
): Promise<AlertasReceta> {
  const params = new URLSearchParams({
    hospitalId: query.hospitalId,
    idPaciente: query.idPaciente,
    idFarmaco: query.idFarmaco,
  });
  return apiFetch<AlertasReceta>(`/recetas/alertas?${params.toString()}`);
}

/** `GET /recetas/:id`: detalle para la vista imprimible (gate `recetas.ver`). */
export function obtenerDetalle(id: string): Promise<RecetaDetalle> {
  return apiFetch<RecetaDetalle>(`/recetas/${id}`);
}

/**
 * Dispensación contra una receta (`POST /recetas/:id/dispensaciones`): exige el
 * permiso `recetas.dispensar` (roles FARMACEUTA, HOSPITAL_ADMIN o SUPER_ADMIN).
 */
export function dispensar(
  id: string,
  payload: DispensarRecetaRequest,
): Promise<DispensarRecetaResponse> {
  return apiFetch<DispensarRecetaResponse>(`/recetas/${id}/dispensaciones`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Emisión de una receta (`POST /recetas`, gate `recetas.emitir` + rol médico). */
export function crear(payload: CrearRecetaRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/recetas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Alta atómica de las recetas de una consulta (`POST /recetas/lote`). El
 * servidor toma paciente y médico del body/actor y crea todos los estados.
 */
export function crearLote(
  payload: CrearRecetasLoteRequest,
): Promise<CrearRecetasLoteResponse> {
  return apiFetch<CrearRecetasLoteResponse>('/recetas/lote', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Edición de una receta propia (`PATCH /recetas/:id`). */
export function actualizar(
  id: string,
  payload: ActualizarRecetaRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/recetas/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Baja lógica de una receta propia (`DELETE /recetas/:id`). */
export function darDeBaja(id: string, hospitalId: string): Promise<void> {
  const params = new URLSearchParams({ hospitalId });
  return apiFetch<void>(`/recetas/${id}?${params.toString()}`, {
    method: 'DELETE',
  });
}
