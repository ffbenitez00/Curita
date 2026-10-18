import { apiFetch } from '@/lib/http';
import type {
  ListarPermisosResponse,
  ListarRolesResponse,
  ReemplazarPermisosRequest,
} from '@/types/permiso';

/**
 * Roles y permisos son globales: no viajan con `hospitalId`. La autorizacion
 * la resuelve el middleware segun el rol del actor.
 */
export function listarRoles(): Promise<ListarRolesResponse> {
  return apiFetch<ListarRolesResponse>('/roles');
}

export function listarPermisos(): Promise<ListarPermisosResponse> {
  return apiFetch<ListarPermisosResponse>('/permisos');
}

/**
 * Reemplaza el conjunto completo de permisos del rol. Es un `PUT` y no un
 * delta: el server da de baja los que salen y activa los que entran.
 */
export function reemplazarPermisos(
  idRol: string,
  payload: ReemplazarPermisosRequest,
): Promise<void> {
  return apiFetch<void>(`/roles/${idRol}/permisos`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
