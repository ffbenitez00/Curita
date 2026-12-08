import type { Request, Response } from 'express';

import type { Actor } from '../../middleware/authorize.js';
import type {
  ActualizarLoteBody,
  ActualizarRecetaBody,
  AlertasRecetaQuery,
  CrearLoteBody,
  CrearRecetaBody,
  CrearRecetasLoteBody,
  DispensarRecetaBody,
  ListarLotesQuery,
  ListarMisEmisionesQuery,
  ListarMisRecetasQuery,
  ListarRecetasQuery,
  RegistrarEstadoLoteBody,
  RegistrarEstadoRecetaBody,
  StockLotesQuery,
} from './lote.schemas.js';
import type { LoteService } from './lote.service.js';

export function createLoteController(service: LoteService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarLotesQuery;
      const resultado = await service.listar(res.locals.actor as Actor, query);
      res.json(resultado);
    },

    async listarStock(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as StockLotesQuery;
      const resultado = await service.listarStock(
        res.locals.actor as Actor,
        query,
      );
      res.json(resultado);
    },

    async listarRecetas(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarRecetasQuery;
      const permisos = (res.locals.permisos as string[] | undefined) ?? [];
      const resultado = await service.listarRecetas(
        res.locals.actor as Actor,
        query,
        permisos,
      );
      res.json(resultado);
    },

    async obtenerAlertasReceta(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as AlertasRecetaQuery;
      const resultado = await service.obtenerAlertasReceta(
        res.locals.actor as Actor,
        query,
      );
      res.json(resultado);
    },

    async listarMisRecetas(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarMisRecetasQuery;
      const resultado = await service.listarMisRecetas(
        res.locals.actor as Actor,
        query,
      );
      res.json(resultado);
    },

    async listarMisEmisiones(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarMisEmisionesQuery;
      const permisos = (res.locals.permisos as string[] | undefined) ?? [];
      const resultado = await service.listarMisEmisiones(
        res.locals.actor as Actor,
        query,
        permisos,
      );
      res.json(resultado);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearLoteBody;
      const resultado = await service.crear(res.locals.actor as Actor, body);
      res.status(201).json(resultado);
    },

    async actualizar(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as ActualizarLoteBody;
      const resultado = await service.actualizar(res.locals.actor as Actor, {
        idLote: req.params.id as string,
        ...body,
      });
      res.json(resultado);
    },

    async registrarEstadoLote(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarEstadoLoteBody;
      const resultado = await service.registrarEstadoLote(
        res.locals.actor as Actor,
        { idLote: req.params.id as string, ...body },
      );
      res.status(201).json(resultado);
    },

    async obtenerEstadoLote(req: Request, res: Response): Promise<void> {
      // El hospital no se pasa al servicio: ya viaja en
      // `actor.idHospitalActivo`, que el middleware resolvio desde el query.
      const estado = await service.obtenerEstadoLoteActual(
        res.locals.actor as Actor,
        // `validateParams` ya garantizo que el id es un uuid.
        req.params.id as string,
      );
      res.json(estado);
    },

    async crearReceta(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearRecetaBody;
      const resultado = await service.crearReceta(
        res.locals.actor as Actor,
        body,
      );
      res.status(201).json(resultado);
    },

    async crearRecetas(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearRecetasLoteBody;
      const resultado = await service.crearRecetas(
        res.locals.actor as Actor,
        body,
      );
      res.status(201).json(resultado);
    },

    async actualizarReceta(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as ActualizarRecetaBody;
      const resultado = await service.actualizarReceta(
        res.locals.actor as Actor,
        { idReceta: req.params.id as string, ...body },
      );
      res.json(resultado);
    },

    async darDeBajaReceta(req: Request, res: Response): Promise<void> {
      await service.darDeBajaReceta(
        res.locals.actor as Actor,
        req.params.id as string,
      );
      res.status(204).end();
    },

    async obtenerRecetaDetalle(req: Request, res: Response): Promise<void> {
      const permisos = (res.locals.permisos as string[] | undefined) ?? [];
      const detalle = await service.obtenerRecetaDetalle(
        res.locals.actor as Actor,
        // `validateParams` ya garantizo que el id es un uuid.
        req.params.id as string,
        permisos,
      );
      res.json(detalle);
    },

    async registrarEstadoReceta(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarEstadoRecetaBody;
      const resultado = await service.registrarEstadoReceta(
        res.locals.actor as Actor,
        { idReceta: req.params.id as string, ...body },
      );
      res.status(201).json(resultado);
    },

    async dispensarReceta(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as DispensarRecetaBody;
      const resultado = await service.dispensarReceta(
        res.locals.actor as Actor,
        { idReceta: req.params.id as string, ...body },
      );
      res.status(201).json(resultado);
    },
  };
}
