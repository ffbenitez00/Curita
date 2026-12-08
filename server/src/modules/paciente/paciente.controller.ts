import type { Request, Response } from 'express';

import type { ActorHospital } from '../../lib/auth-context.js';
import type {
  ActualizarPacienteBody,
  CrearPacienteBody,
  CrearPersonaBody,
  DisponibilidadPacienteQuery,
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

    async obtenerPropio(_req: Request, res: Response): Promise<void> {
      const paciente = await service.obtenerPropio(
        res.locals.actor as ActorHospital,
      );
      res.json(paciente);
    },

    async disponibilidad(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as DisponibilidadPacienteQuery;
      const resultado = await service.disponibilidad(query.numeroDocumento);
      res.json(resultado);
    },

    async condiciones(req: Request, res: Response): Promise<void> {
      const { idPersona } = req.params as PacienteIdParams;
      const condiciones = await service.condiciones(idPersona);
      res.json({ condiciones });
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearPacienteBody;
      const resultado = await service.crear(body);
      res.status(201).json(resultado);
    },

    async crearPersona(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearPersonaBody;
      const resultado = await service.crear(body);
      res.status(201).json(resultado);
    },

    async actualizar(req: Request, res: Response): Promise<void> {
      const { idPersona } = req.params as PacienteIdParams;
      const body = res.locals.body as ActualizarPacienteBody;
      const paciente = await service.actualizar(idPersona, body);
      res.json(paciente);
    },
  };
}
