import type { Request, Response } from 'express';

import type { ProfesionalService } from './profesional.service.js';
import type {
  AsignarEspecialidadBody,
  CrearEspecialidadBody,
  ListarProfesionalesQuery,
  RegistrarMedicoBody,
} from './profesional.schemas.js';

export function createProfesionalController(service: ProfesionalService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarProfesionalesQuery;
      const resultado = await service.listar({
        idEspecialidad: query.idEspecialidad,
        soloActivos: query.soloActivos,
        limit: query.porPagina,
        offset: (query.pagina - 1) * query.porPagina,
      });
      res.json(resultado);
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
      const resultado = await service.asignarEspecialidad({
        idPersona,
        idEspecialidad: body.idEspecialidad,
      });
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
