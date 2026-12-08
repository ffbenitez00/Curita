import type { Request, Response } from 'express';

import type { Actor } from '../../middleware/authorize.js';
import type {
  ActualizarConsultorioBody,
  AsignarTurnoManualBody,
  BajaTurnosBody,
  CrearConsultorioBody,
  CrearTandaBody,
  CrearTurnoBody,
  ListarTurnosQuery,
  ListarVisitasQuery,
  MarcarAusentesBody,
  PublicarTurnosBody,
  RegistrarEstadoTurnoBody,
  RegistrarVisitaBody,
  SalaEsperaQuery,
  SolicitarTurnoBody,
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

    async listarSalaEspera(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as SalaEsperaQuery;
      const resultado = await service.listarSalaEspera(
        res.locals.actor as Actor,
        query,
      );
      res.json(resultado);
    },

    async obtener(req: Request, res: Response): Promise<void> {
      const permisos = (res.locals.permisos as string[] | undefined) ?? [];
      const resultado = await service.obtener(
        res.locals.actor as Actor,
        req.params.id as string,
        permisos,
      );
      res.json(resultado);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearTurnoBody;
      const resultado = await service.crear(res.locals.actor as Actor, body);
      res.status(201).json(resultado);
    },

    async crearTanda(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearTandaBody;
      const resultado = await service.crearTanda(
        res.locals.actor as Actor,
        body,
      );
      res.status(201).json(resultado);
    },

    async actualizarConsultorio(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as ActualizarConsultorioBody;
      const resultado = await service.actualizarConsultorio(
        res.locals.actor as Actor,
        { idTurno: req.params.id as string, ...body },
      );
      res.json(resultado);
    },

    async darDeBaja(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as BajaTurnosBody;
      const resultado = await service.darDeBaja(
        res.locals.actor as Actor,
        body,
      );
      res.json(resultado);
    },

    async publicarTurnos(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as PublicarTurnosBody;
      const resultado = await service.publicarTurnos(
        res.locals.actor as Actor,
        body,
      );
      res.json(resultado);
    },

    async marcarAusentes(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as MarcarAusentesBody;
      const resultado = await service.marcarAusentes(
        res.locals.actor as Actor,
        body,
      );
      res.json(resultado);
    },

    async asignarManual(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as AsignarTurnoManualBody;
      const resultado = await service.asignarManual(
        res.locals.actor as Actor,
        body,
      );
      res.status(201).json(resultado);
    },

    async solicitar(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as SolicitarTurnoBody;
      const resultado = await service.solicitar(res.locals.actor as Actor, {
        idTurno: req.params.id as string,
        ...body,
      });
      res.status(201).json(resultado);
    },

    async cancelarSolicitud(req: Request, res: Response): Promise<void> {
      const resultado = await service.cancelarSolicitud(
        res.locals.actor as Actor,
        { idTurno: req.params.id as string },
      );
      res.status(201).json(resultado);
    },

    async listarVisitas(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarVisitasQuery;
      const visitas = await service.listarVisitas(query);
      res.json(visitas);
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

    async listarCatalogoTanda(_req: Request, res: Response): Promise<void> {
      const catalogo = await service.listarCatalogoTanda(
        res.locals.actor as Actor,
      );
      res.json(catalogo);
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
