import type { Request, Response } from 'express';

import type { ActorHospital } from '../../lib/auth-context.js';
import type { ProfesionalService } from './profesional.service.js';
import type {
  AsignarEspecialidadBody,
  CrearEspecialidadBody,
  EspecialidadHospitalQuery,
  CrearProfesionalBody,
  DisponibilidadProfesionalQuery,
  ListarProfesionalesQuery,
  RegistrarMedicoBody,
} from './profesional.schemas.js';

export function createProfesionalController(service: ProfesionalService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarProfesionalesQuery;
      const actor = res.locals.actor as ActorHospital;
      const resultado = await service.listar(
        {
          idEspecialidad: query.idEspecialidad,
          idHospital: query.idHospital,
          soloActivos: query.soloActivos,
          orden: query.orden,
          direccion: query.direccion,
          limit: query.porPagina,
          offset: (query.pagina - 1) * query.porPagina,
        },
        actor,
      );
      res.json(resultado);
    },

    async disponibilidad(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as DisponibilidadProfesionalQuery;
      const actor = res.locals.actor as ActorHospital;
      const resultado = await service.disponibilidad(
        actor,
        query.numeroDocumento,
      );
      res.json(resultado);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearProfesionalBody;
      const actor = res.locals.actor as ActorHospital;
      const resultado = await service.crear(actor, body);
      res.status(201).json(resultado);
    },

    async registrarMedico(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarMedicoBody;
      const resultado = await service.registrarMedico(body);
      res.status(201).json(resultado);
    },

    async registrarEnfermero(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarMedicoBody;
      const resultado = await service.registrarEnfermero(body);
      res.status(201).json(resultado);
    },

    async registrarFarmaceuta(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarMedicoBody;
      const resultado = await service.registrarFarmaceuta(body);
      res.status(201).json(resultado);
    },

    async asignarEspecialidad(req: Request, res: Response): Promise<void> {
      const { idPersona } = req.params as { idPersona: string };
      const body = res.locals.body as AsignarEspecialidadBody;
      const actor = res.locals.actor as ActorHospital;
      const resultado = await service.asignarEspecialidad(
        {
          idPersona,
          idEspecialidad: body.idEspecialidad,
          idHospital: body.idHospital,
        },
        actor,
      );
      res.status(200).json(resultado);
    },

    async quitarEspecialidad(req: Request, res: Response): Promise<void> {
      const { idPersona, idEspecialidad } = req.params as {
        idPersona: string;
        idEspecialidad: string;
      };
      const { idHospital } = res.locals.query as EspecialidadHospitalQuery;
      const actor = res.locals.actor as ActorHospital;
      const resultado = await service.quitarEspecialidad(
        { idPersona, idEspecialidad, idHospital },
        actor,
      );
      res.status(200).json(resultado);
    },

    async listarEspecialidades(_req: Request, res: Response): Promise<void> {
      const especialidades = await service.listarEspecialidades();
      res.json(especialidades);
    },

    async crearEspecialidad(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearEspecialidadBody;
      const resultado = await service.crearEspecialidad(body);
      res.status(201).json(resultado);
    },
  };
}
