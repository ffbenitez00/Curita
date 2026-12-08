import type { Request, Response } from 'express';

import type {
  ActualizarExcipienteBody,
  ActualizarFarmacoBody,
  ActualizarPrincipioActivoBody,
  BuscarFarmacoQuery,
  CrearExcipienteBody,
  CrearFarmacoBody,
  CrearPrincipioActivoBody,
} from './farmaco.schemas.js';
import type { FarmacoService } from './farmaco.service.js';

/** Express 5 tipa `req.params[x]` como `string | string[]`; un id es uno solo. */
function tomarId(valor: string | string[] | undefined): string {
  return Array.isArray(valor) ? valor[0]! : (valor as string);
}

export function createFarmacoController(service: FarmacoService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as BuscarFarmacoQuery;
      const resultado = await service.buscar(query);
      res.json(resultado);
    },

    async obtener(req: Request, res: Response): Promise<void> {
      const farmaco = await service.obtener(tomarId(req.params.id));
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

    async actualizar(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as ActualizarFarmacoBody;
      const resultado = await service.actualizar(tomarId(req.params.id), body);
      res.json(resultado);
    },

    async darDeBaja(req: Request, res: Response): Promise<void> {
      await service.darDeBaja(tomarId(req.params.id));
      res.status(204).end();
    },

    async crearPrincipioActivo(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearPrincipioActivoBody;
      res.status(201).json(await service.crearPrincipioActivo(body));
    },

    async actualizarPrincipioActivo(
      req: Request,
      res: Response,
    ): Promise<void> {
      const body = res.locals.body as ActualizarPrincipioActivoBody;
      await service.actualizarPrincipioActivo(tomarId(req.params.id), body);
      res.status(204).end();
    },

    async darDeBajaPrincipioActivo(req: Request, res: Response): Promise<void> {
      await service.darDeBajaPrincipioActivo(tomarId(req.params.id));
      res.status(204).end();
    },

    async crearExcipiente(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearExcipienteBody;
      res.status(201).json(await service.crearExcipiente(body));
    },

    async actualizarExcipiente(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as ActualizarExcipienteBody;
      await service.actualizarExcipiente(tomarId(req.params.id), body);
      res.status(204).end();
    },

    async darDeBajaExcipiente(req: Request, res: Response): Promise<void> {
      await service.darDeBajaExcipiente(tomarId(req.params.id));
      res.status(204).end();
    },
  };
}
