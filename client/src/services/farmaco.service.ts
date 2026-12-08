import { apiFetch } from '@/lib/http';
import type {
  ActualizarFarmacoRequest,
  CrearFarmacoRequest,
  ExcipienteListado,
  FarmacoDetalle,
  ListarFarmacosResponse,
  NombreCatalogoRequest,
  PrincipioActivoListado,
} from '@/types/farmaco';

/**
 * Búsqueda del catálogo. El endpoint acepta un término opcional (0 a 100
 * caracteres) y página/tamaño de página: sin término lista todo el catálogo
 * activo, por eso la pestaña Catálogo puede mostrarlo paginado y los selects
 * filtran por texto.
 */
export function buscar(
  search: string,
  opciones: {
    pagina?: number;
    porPagina?: number;
    orden?: string;
    direccion?: 'asc' | 'desc';
  } = {},
): Promise<ListarFarmacosResponse> {
  const params = new URLSearchParams({
    search: search.trim(),
    pagina: String(opciones.pagina ?? 1),
    porPagina: String(opciones.porPagina ?? 20),
  });
  if (opciones.orden) params.set('orden', opciones.orden);
  if (opciones.direccion) params.set('direccion', opciones.direccion);
  return apiFetch<ListarFarmacosResponse>(`/farmacos?${params.toString()}`);
}

export function obtener(id: string): Promise<FarmacoDetalle> {
  return apiFetch<FarmacoDetalle>(`/farmacos/${id}`);
}

/** Catálogo global de principios activos para el alta: `farmacos.ver`. */
export function listarPrincipiosActivos(): Promise<PrincipioActivoListado[]> {
  return apiFetch<PrincipioActivoListado[]>('/principios-activos');
}

/** Catálogo global de excipientes para el alta: `farmacos.ver`. */
export function listarExcipientes(): Promise<ExcipienteListado[]> {
  return apiFetch<ExcipienteListado[]>('/excipientes');
}

/** Alta de fármaco en el catálogo: `farmacos.gestionar`. */
export function crear(payload: CrearFarmacoRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/farmacos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Edición del catálogo: solo SUPER_ADMIN global (`farmacos.gestionar`). */
export function actualizar(
  id: string,
  payload: ActualizarFarmacoRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/farmacos/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Baja lógica del catálogo: solo SUPER_ADMIN global (`farmacos.gestionar`). */
export function darDeBaja(id: string): Promise<void> {
  return apiFetch<void>(`/farmacos/${id}`, { method: 'DELETE' });
}

/** Alta inline de un principio activo (`farmacos.gestionar`). */
export function crearPrincipioActivo(
  payload: NombreCatalogoRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/principios-activos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Alta inline de un excipiente (`farmacos.gestionar`). */
export function crearExcipiente(
  payload: NombreCatalogoRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/excipientes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
