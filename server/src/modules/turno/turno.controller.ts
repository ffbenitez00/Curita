import type { Request, Response } from 'express';

import type { Actor } from '../../middleware/authorize.js';
import type {
  CrearConsultorioBody,
  CrearTurnoBody,
  ListarTurnosQuery,
  RegistrarEstadoTurnoBody,
  RegistrarVisitaBody,
} from './turno.schemas.js';
import type { TurnoService } from './turno.service.js';

export function createTurnoController(service: TurnoService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarTurnosQuery;
      const permisos = (res.locals.permisos as string[] | undefined) ?? [];
      const resultado = await service.listar(
        res.locals.actor as Actor,
        query,
        permisos,
      );
      res.json(resultado);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearTurnoBody;
      const resultado = await service.crear(res.locals.actor as Actor, body);
      res.status(201).json(resultado);
    },

    async registrarEstado(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarEstadoTurnoBody;
      const resultado = await service.registrarEstado(
        res.locals.actor as Actor,
        { idTurno: req.params.id as string, ...body },
      );
      res.status(201).json(resultado);
    },

    async registrarVisita(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarVisitaBody;
      const resultado = await service.registrarVisita(
        res.locals.actor as Actor,
        { idTurno: req.params.id as string, ...body },
      );
      res.status(201).json(resultado);
    },

    async listarConsultorios(_req: Request, res: Response): Promise<void> {
      const consultorios = await service.listarConsultorios(
        res.locals.actor as Actor,
      );
      res.json(consultorios);
    },

    async crearConsultorio(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearConsultorioBody;
      const resultado = await service.crearConsultorio(
        res.locals.actor as Actor,
        body,
      );
      res.status(201).json(resultado);
    },
  };
}
