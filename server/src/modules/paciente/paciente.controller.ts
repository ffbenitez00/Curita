import type { Request, Response } from 'express';

import type {
  CrearPacienteBody,
  ListarPacientesQuery,
  PacienteIdParams,
} from './paciente.schemas.js';
import type { PacienteService } from './paciente.service.js';

export function createPacienteController(service: PacienteService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarPacientesQuery;
      const resultado = await service.listar(query);
      res.json(resultado);
    },

    async obtener(req: Request, res: Response): Promise<void> {
      const { idPersona } = req.params as PacienteIdParams;
      const paciente = await service.obtener(idPersona);
      res.json(paciente);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearPacienteBody;
      const resultado = await service.crear(body);
      res.status(201).json(resultado);
    },
  };
}
