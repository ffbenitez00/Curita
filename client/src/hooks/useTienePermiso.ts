import { useMemo } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';

/**
 * El permiso es la autoridad de acceso a una vista; el rol queda como el
 * contenedor que lo agrupa (`permiso_rol`). Los permisos viajan por sesión,
 * agrupados por rol (`SessionRol.permisos`), y se evalúan sobre el rol de la
 * vista activa: los permisos directos (`usuario_permiso`) no cuentan.
 *
 * Devuelve una funcion estable para que no rompa los `useMemo` de los
 * consumidores en cada render.
 */
/** Array inmutable para que `permisos ?? []` no recree la ref en cada render. */
const SIN_PERMISOS: string[] = [];

export function useTienePermiso(): (nombre: string) => boolean {
  const { session } = useAuth();
  const { vistaActiva } = useVista();

  const permisos = useMemo(() => {
    const rolDeLaVista = session?.roles.find(
      (rol) => rol.id === vistaActiva?.idRol,
    );
    return rolDeLaVista?.permisos ?? SIN_PERMISOS;
  }, [session, vistaActiva]);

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
