import { useMemo } from 'react';

import { useAuth } from '@/context/AuthContext';

/**
 * El permiso es la autoridad de acceso a una vista; el rol queda como el
 * contenedor que lo agrupa (`permiso_rol`). Lee `session.permisos`, que
 * `GET /auth/me` ya compone como la union de los permisos de todos los roles
 * del usuario mas los directos (`usuario_permiso`).
 *
 * Devuelve una funcion estable para que no rompa los `useMemo` de los
 * consumidores en cada render.
 */
/** Array inmutable para que `session?.permisos ?? []` no recree la ref en cada render. */
const SIN_PERMISOS: string[] = [];

export function useTienePermiso(): (nombre: string) => boolean {
  const { session } = useAuth();
  const permisos = session?.permisos ?? SIN_PERMISOS;

  return useMemo(() => {
    const conjunto = new Set(permisos);
    return (nombre: string) => conjunto.has(nombre);
  }, [permisos]);
}

/** `true` si el usuario tiene al menos uno de los permisos indicados. */
export function useTieneAlguno(nombres: string[]): boolean {
  const tienePermiso = useTienePermiso();
  return useMemo(
    () => nombres.some((nombre) => tienePermiso(nombre)),
    [nombres, tienePermiso],
  );
}
