import type { Request, Response } from 'express';

import type { Actor } from '../../middleware/authorize.js';
import type { EstudioService } from './estudio.service.js';
import type {
  CrearEstudioBody,
  ListarEstudiosQuery,
  RegistrarEstadoEstudioBody,
} from './estudio.schemas.js';

export function createEstudioController(service: EstudioService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarEstudiosQuery;
      const actor = res.locals.actor as Actor;
      const resultado = await service.listar(actor, {
        idPaciente: query.idPaciente,
        idHospital: query.idHospital,
        limit: query.porPagina,
        offset: (query.pagina - 1) * query.porPagina,
      });
      res.json(resultado);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearEstudioBody;
      const actor = res.locals.actor as Actor;
      const resultado = await service.crear(actor, body);
      res.status(201).json(resultado);
    },

    async registrarEstado(req: Request, res: Response): Promise<void> {
      const idEstudio = req.params.id as string;
      const body = res.locals.body as RegistrarEstadoEstudioBody;
      const actor = res.locals.actor as Actor;
      const resultado = await service.registrarEstado({
        idEstudio,
        estado: body.estado,
        idUsuario: actor.usuarioId,
      });
      res.status(201).json(resultado);
    },

    async obtenerEstadoActual(req: Request, res: Response): Promise<void> {
      const resultado = await service.obtenerEstadoActual(
        req.params.id as string,
      );
      res.json(resultado);
    },

    async listarCondiciones(_req: Request, res: Response): Promise<void> {
      const condiciones = await service.listarCondiciones();
      res.json(condiciones);
    },
  };
}
