import type { Request, Response } from 'express';

import type { DashboardService } from './dashboard.service.js';

export function createDashboardController(service: DashboardService) {
  return {
    async resumen(_req: Request, res: Response): Promise<void> {
      const resumen = await service.getResumen();
      res.json(resumen);
    },
  };
}
