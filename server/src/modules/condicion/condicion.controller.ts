import type { Request, Response } from 'express';

import type {
  CondicionIdParams,
  ContraindicadoConBody,
  ContraindicadoEnBody,
  ContraindicadoEnParams,
  CrearCondicionBody,
  EditarCondicionBody,
  FarmacoContraindicadoParams,
  FarmacoRelacionadoParams,
} from './condicion.schemas.js';
import type { CondicionService } from './condicion.service.js';

export function createCondicionController(service: CondicionService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const condiciones = await service.listar();
      res.json(condiciones);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearCondicionBody;
      const resultado = await service.crear(body);
      res.status(201).json(resultado);
    },

    async editar(req: Request, res: Response): Promise<void> {
      const { id } = req.params as CondicionIdParams;
      const body = res.locals.body as EditarCondicionBody;
      await service.editar(id, body);
      res.status(204).send();
    },

    async darDeBaja(req: Request, res: Response): Promise<void> {
      const { id } = req.params as CondicionIdParams;
      await service.darDeBaja(id);
      res.status(204).send();
    },

    async agregarContraindicadoEn(req: Request, res: Response): Promise<void> {
      const { id } = req.params as CondicionIdParams;
      const body = res.locals.body as ContraindicadoEnBody;
      const resultado = await service.agregarContraindicadoEn(id, body);
      res.status(201).json(resultado);
    },

    async quitarContraindicadoEn(req: Request, res: Response): Promise<void> {
      const { id, idContraindicado } = req.params as ContraindicadoEnParams;
      await service.quitarContraindicadoEn(id, idContraindicado);
      res.status(204).send();
    },

    async agregarContraindicadoCon(req: Request, res: Response): Promise<void> {
      const { id } = req.params as FarmacoContraindicadoParams;
      const body = res.locals.body as ContraindicadoConBody;
      const resultado = await service.agregarContraindicadoCon(id, body);
      res.status(201).json(resultado);
    },

    async quitarContraindicadoCon(req: Request, res: Response): Promise<void> {
      const { id, idRelacionado } = req.params as FarmacoRelacionadoParams;
      await service.quitarContraindicadoCon(id, idRelacionado);
      res.status(204).send();
    },
  };
}
