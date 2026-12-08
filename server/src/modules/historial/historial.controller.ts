import type { Request, Response } from 'express';

import type { ActorHospital } from '../../lib/auth-context.js';
import type { HistorialQuery } from './historial.schemas.js';
import type { HistorialService } from './historial.service.js';

export function createHistorialController(service: HistorialService) {
  return {
    async obtener(_req: Request, res: Response): Promise<void> {
      const { idPersona } = res.locals.params as { idPersona: string };
      const { alcance } = res.locals.query as HistorialQuery;
      const historial = await service.obtener(
        res.locals.actor as ActorHospital,
        idPersona,
        alcance,
      );
      res.json(historial);
    },

    async obtenerPropio(_req: Request, res: Response): Promise<void> {
      const historial = await service.obtenerPropio(
        res.locals.actor as ActorHospital,
      );
      res.json(historial);
    },
  };
}
