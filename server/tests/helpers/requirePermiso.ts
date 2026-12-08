import { vi } from 'vitest';

import {
  createRequirePermiso,
  type RequirePermiso,
} from '../../src/middleware/authorize.js';

/**
 * `requirePermiso` real (la misma cadena que corre en produccion) con los
 * repositorios sustituidos por fakes: `permisos` es lo que el rol del actor
 * tiene en `permiso_rol`.
 *
 * El request debe mandar `X-Rol-Activo: rol-r1:h1` (la asignacion del fake);
 * quitar un permiso de la lista simula el rol sin esa asignacion (lo que en
 * produccion seria un `DELETE` de la fila en `permiso_rol`), y el middleware
 * responde 403 `PERMISO_INSUFICIENTE` sin llegar al controller.
 */
export function requirePermisoCon(
  permisos: string[],
  rolNombre = 'MEDICO',
): RequirePermiso {
  return createRequirePermiso({
    usuarioRolRepository: {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([
          { idRol: 'rol-r1', rolNombre, idHospital: 'h1' },
        ]),
    },
    permisoRepository: {
      listarNombresAgrupadosPorRol: vi
        .fn()
        .mockResolvedValue(new Map([['rol-r1', permisos]])),
    },
  });
}
