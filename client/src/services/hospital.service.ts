import { apiFetch } from '@/lib/http';
import type {
  ConfiguracionHospital,
  CrearHospitalRequest,
  EditarHospitalRequest,
  FiltroHospitalEstado,
  ListarHospitalesResponse,
} from '@/types/hospital';

/**
 * Listado de hospitales. El server filtra por texto (`q`) y estado; el client
 * pide el máximo por página porque la lista es pequeña y no pagina en la UI.
 */
export function listar(filtros?: {
  q?: string;
  estado?: FiltroHospitalEstado;
  orden?: string;
  direccion?: 'asc' | 'desc';
}): Promise<ListarHospitalesResponse> {
  const params = new URLSearchParams({ porPagina: '100' });
  if (filtros?.q) {
    params.set('q', filtros.q);
  }
  if (filtros?.estado && filtros.estado !== 'activos') {
    params.set('estado', filtros.estado);
  }
  if (filtros?.orden) {
    params.set('orden', filtros.orden);
  }
  if (filtros?.direccion) {
    params.set('direccion', filtros.direccion);
  }
  return apiFetch<ListarHospitalesResponse>(`/hospitales?${params.toString()}`);
}

/** Alta de hospital: `POST /hospitales` exige `hospitales.crear`. */
export function crear(payload: CrearHospitalRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/hospitales', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Edición parcial de un hospital: `PATCH /hospitales/:id` exige `hospitales.editar`. */
export function actualizar(
  id: string,
  payload: EditarHospitalRequest,
): Promise<void> {
  return apiFetch<void>(`/hospitales/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Baja lógica de un hospital: `DELETE /hospitales/:id` exige `hospitales.baja`. */
export function darDeBaja(id: string): Promise<void> {
  return apiFetch<void>(`/hospitales/${id}`, { method: 'DELETE' });
}

/**
 * Alta lógica de un hospital dado de baja: `POST /hospitales/:id/reactivar`
 * exige `hospitales.baja` (mismo permiso que la baja, patrón `usuarios`).
 */
export function reactivar(id: string): Promise<void> {
  return apiFetch<void>(`/hospitales/${id}/reactivar`, { method: 'POST' });
}

/**
 * Sube (o reemplaza) el logo institucional: `POST /hospitales/:id/logo`
 * (multipart, campo `logo`, solo PNG ≤ 2 MB) exige `hospitales.configurar`
 * con alcance del hospital propio o global.
 */
export function subirLogo(id: string, archivo: File): Promise<void> {
  const formData = new FormData();
  formData.append('logo', archivo);
  // `apiFetch` no fija `Content-Type` cuando el body es `FormData`: el browser
  // arma el multipart con su `boundary`.
  return apiFetch<void>(`/hospitales/${id}/logo`, {
    method: 'POST',
    body: formData,
  });
}

/** Elimina el logo: `DELETE /hospitales/:id/logo` exige `hospitales.configurar`. */
export function eliminarLogo(id: string): Promise<void> {
  return apiFetch<void>(`/hospitales/${id}/logo`, { method: 'DELETE' });
}

/**
 * Configuracion de un hospital puntual: HOSPITAL_ADMIN alcanza solo el suyo y
 * SUPER_ADMIN global cualquiera (define el server). Se exige
 * `hospitales.configurar` para leer.
 */
export function obtenerConfiguracion(
  id: string,
): Promise<ConfiguracionHospital> {
  return apiFetch<ConfiguracionHospital>(`/hospitales/${id}/configuracion`);
}

export function actualizarConfiguracion(
  id: string,
  body: { minutosTolerancia: number },
): Promise<void> {
  return apiFetch<void>(`/hospitales/${id}/configuracion`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}
