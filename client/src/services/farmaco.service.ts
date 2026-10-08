import { apiFetch } from '@/lib/http';
import type {
  CrearFarmacoRequest,
  ExcipienteListado,
  FarmacoDetalle,
  ListarFarmacosResponse,
  PrincipioActivoListado,
} from '@/types/farmaco';

/**
 * El endpoint exige un término de búsqueda (1 a 100 caracteres); por eso no
 * existe un "listar todo". El catálogo de la pestaña y los selects lo usan.
 */
export function buscar(
  search: string,
  limite = 20,
): Promise<ListarFarmacosResponse> {
  const params = new URLSearchParams({
    search: search.trim(),
    limite: String(limite),
  });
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
