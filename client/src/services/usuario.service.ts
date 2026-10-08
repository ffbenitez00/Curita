import { apiFetch } from '@/lib/http';
import type { Paginado } from '@/types/api';
import type {
  ActualizarUsuarioRequest,
  AgregarRolRequest,
  CrearUsuarioRequest,
  ListarUsuariosQuery,
  Usuario,
  UsuarioDetalle,
} from '@/types/usuario';

/**
 * El hospital activo viaja siempre como query param: `requireActor` corre antes
 * de `validateBody`, asi que en los POST/PATCH el `hospitalId` del body todavia
 * no existe y el alcance se resuelve desde el query.
 */
function scope(
  hospitalId: string,
  params: Record<string, string> = {},
): string {
  const query = new URLSearchParams({ hospitalId, ...params });
  return query.toString();
}

export function listar(query: ListarUsuariosQuery): Promise<Paginado<Usuario>> {
  const { hospitalId, q, rol, estado, pagina, porPagina } = query;

  const params: Record<string, string> = {
    estado: estado ?? 'activos',
    pagina: String(pagina ?? 1),
    porPagina: String(porPagina ?? 20),
  };
  if (q?.trim()) params.q = q.trim();
  if (rol) params.rol = rol;

  return apiFetch<Paginado<Usuario>>(`/usuarios?${scope(hospitalId, params)}`);
}

export function obtener(
  id: string,
  hospitalId: string,
): Promise<UsuarioDetalle> {
  return apiFetch<UsuarioDetalle>(`/usuarios/${id}?${scope(hospitalId)}`);
}

export function crear(
  hospitalId: string,
  payload: CrearUsuarioRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/usuarios?${scope(hospitalId)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function actualizar(
  id: string,
  hospitalId: string,
  payload: ActualizarUsuarioRequest,
): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}?${scope(hospitalId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function agregarRol(
  id: string,
  hospitalId: string,
  payload: AgregarRolRequest,
): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}/roles?${scope(hospitalId)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function quitarRol(
  id: string,
  hospitalId: string,
  rol: string,
): Promise<void> {
  return apiFetch<void>(
    `/usuarios/${id}/roles/${encodeURIComponent(rol)}?${scope(hospitalId)}`,
    { method: 'DELETE' },
  );
}

export function darDeBaja(id: string, hospitalId: string): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}/baja?${scope(hospitalId)}`, {
    method: 'POST',
  });
}

export function reactivar(id: string, hospitalId: string): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}/reactivar?${scope(hospitalId)}`, {
    method: 'POST',
  });
}
