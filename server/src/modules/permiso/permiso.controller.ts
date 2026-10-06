import type { Request, Response } from 'express';

import type { PermisoService } from './permiso.service.js';
import type { ReemplazarPermisosBody, RolIdParams } from './permiso.schemas.js';

export function createPermisoController(service: PermisoService) {
  return {
    async listarRoles(_req: Request, res: Response): Promise<void> {
      res.json(await service.listarRoles());
    },

    async listarPermisos(_req: Request, res: Response): Promise<void> {
      res.json(await service.listarPermisos());
    },

    async reemplazarPermisos(req: Request, res: Response): Promise<void> {
      const { id } = req.params as RolIdParams;
      const body = res.locals.body as ReemplazarPermisosBody;

      await service.reemplazarPermisosDeRol(id, body);
      res.status(204).send();
    },
  };
}
