import { apiFetch } from '@/lib/http';
import type { Paginado } from '@/types/api';
import type {
  ActualizarUsuarioRequest,
  AgregarRolRequest,
  CrearUsuarioRequest,
  DisponibilidadUsuario,
  ListarUsuariosQuery,
  ResetPasswordUsuarioRequest,
  Usuario,
  UsuarioDetalle,
} from '@/types/usuario';

/**
 * El hospital activo viaja como query param cuando existe. Un SUPER_ADMIN
 * global puede omitirlo para operar sobre todas las cuentas. `requireActor`
 * corre antes de `validateBody`, por eso el alcance se resuelve desde el query.
 */
function scope(
  hospitalId?: string,
  params: Record<string, string> = {},
): string {
  const query = new URLSearchParams(params);
  if (hospitalId) {
    query.set('hospitalId', hospitalId);
  }
  return query.toString();
}

export function listar(query: ListarUsuariosQuery): Promise<Paginado<Usuario>> {
  const { hospitalId, q, rol, estado, orden, direccion, pagina, porPagina } =
    query;

  const params: Record<string, string> = {
    estado: estado ?? 'activos',
    pagina: String(pagina ?? 1),
    porPagina: String(porPagina ?? 20),
  };
  if (q?.trim()) params.q = q.trim();
  if (rol) params.rol = rol;
  if (orden) params.orden = orden;
  if (direccion) params.direccion = direccion;

  return apiFetch<Paginado<Usuario>>(`/usuarios?${scope(hospitalId, params)}`);
}

export function obtener(
  id: string,
  hospitalId?: string,
): Promise<UsuarioDetalle> {
  return apiFetch<UsuarioDetalle>(`/usuarios/${id}?${scope(hospitalId)}`);
}

export function disponibilidad(
  numeroDocumento: string,
  hospitalId?: string,
): Promise<DisponibilidadUsuario> {
  return apiFetch<DisponibilidadUsuario>(
    `/usuarios/disponibilidad?${scope(hospitalId, { numeroDocumento })}`,
  );
}

export function crear(
  hospitalId: string | undefined,
  payload: CrearUsuarioRequest,
): Promise<{ id: string; personaId: string }> {
  return apiFetch<{ id: string; personaId: string }>(
    `/usuarios?${scope(hospitalId)}`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function actualizar(
  id: string,
  hospitalId: string | undefined,
  payload: ActualizarUsuarioRequest,
): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}?${scope(hospitalId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function agregarRol(
  id: string,
  hospitalId: string | undefined,
  payload: AgregarRolRequest,
): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}/roles?${scope(hospitalId)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function quitarRol(
  id: string,
  hospitalId: string | undefined,
  idAsignacion: string,
): Promise<void> {
  return apiFetch<void>(
    `/usuarios/${id}/roles/${encodeURIComponent(idAsignacion)}?${scope(hospitalId)}`,
    { method: 'DELETE' },
  );
}

export function darDeBaja(id: string, hospitalId?: string): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}/baja?${scope(hospitalId)}`, {
    method: 'POST',
  });
}

export function reactivar(id: string, hospitalId?: string): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}/reactivar?${scope(hospitalId)}`, {
    method: 'POST',
  });
}

/** Reset por admin: define una contraseña temporal y obliga a cambiarla. */
export function resetearPassword(
  id: string,
  hospitalId: string | undefined,
  payload: ResetPasswordUsuarioRequest,
): Promise<void> {
  return apiFetch<void>(`/usuarios/${id}/reset-password?${scope(hospitalId)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
