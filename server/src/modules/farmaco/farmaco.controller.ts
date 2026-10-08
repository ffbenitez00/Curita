import type { Request, Response } from 'express';

import type {
  BuscarFarmacoQuery,
  CrearFarmacoBody,
} from './farmaco.schemas.js';
import type { FarmacoService } from './farmaco.service.js';

export function createFarmacoController(service: FarmacoService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as BuscarFarmacoQuery;
      const resultado = await service.buscar(query);
      res.json(resultado);
    },

    async obtener(req: Request, res: Response): Promise<void> {
      // Express 5 tipa `req.params[x]` como `string | string[]`; un id es uno
      // solo, asi que se toma el primero.
      const parametro = req.params.id;
      const idFarmaco = Array.isArray(parametro) ? parametro[0] : parametro;
      const farmaco = await service.obtener(idFarmaco!);
      res.json(farmaco);
    },

    async listarCondiciones(_req: Request, res: Response): Promise<void> {
      const condiciones = await service.listarCondiciones();
      res.json(condiciones);
    },

    async listarPrincipiosActivos(_req: Request, res: Response): Promise<void> {
      res.json(await service.listarPrincipiosActivos());
    },

    async listarExcipientes(_req: Request, res: Response): Promise<void> {
      res.json(await service.listarExcipientes());
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearFarmacoBody;
      const resultado = await service.crear(body);
      res.status(201).json(resultado);
    },
  };
}
