import type { Request, Response } from 'express';

import type { HospitalService } from './hospital.service.js';
import type { ListarHospitalesQuery } from './hospital.schemas.js';

export function createHospitalController(service: HospitalService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarHospitalesQuery;
      // const actor = res.locals.actor as Actor; // No se usa, solo SUPER_ADMIN global
      const resultado = await service.listarActivos(query);
      res.json(resultado);
    },
  };
}