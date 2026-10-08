import type { Request, Response } from 'express';

import { AppError } from '../../lib/http-error.js';
import type {
  ActualizarConfiguracionBody,
  ActualizarHospitalBody,
  CrearHospitalBody,
  HospitalIdParams,
  ListarHospitalesQuery,
} from './hospital.schemas.js';
import type { HospitalService } from './hospital.service.js';

export function createHospitalController(service: HospitalService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarHospitalesQuery;
      const resultado = await service.listar(query);
      res.json(resultado);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearHospitalBody;
      const resultado = await service.crear(body);
      res.status(201).json(resultado);
    },

    async actualizar(req: Request, res: Response): Promise<void> {
      const { id } = req.params as HospitalIdParams;
      const body = res.locals.body as ActualizarHospitalBody;
      await service.actualizar(id, body);
      res.status(204).send();
    },

    async obtenerConfiguracion(req: Request, res: Response): Promise<void> {
      const { id } = req.params as HospitalIdParams;
      const configuracion = await service.obtenerConfiguracion(id);
      res.json(configuracion);
    },

    async actualizarConfiguracion(req: Request, res: Response): Promise<void> {
      const { id } = req.params as HospitalIdParams;
      const body = res.locals.body as ActualizarConfiguracionBody;
      await service.actualizarConfiguracion(id, body);
      res.status(204).send();
    },

    async darDeBaja(req: Request, res: Response): Promise<void> {
      const { id } = req.params as HospitalIdParams;
      await service.darDeBaja(id);
      res.status(204).send();
    },

    async reactivar(req: Request, res: Response): Promise<void> {
      const { id } = req.params as HospitalIdParams;
      await service.reactivar(id);
      res.status(204).send();
    },

    async guardarLogo(req: Request, res: Response): Promise<void> {
      const { id } = req.params as HospitalIdParams;
      const archivo = req.file;
      if (!archivo) {
        throw new AppError(
          400,
          'ARCHIVO_REQUERIDO',
          'Adjuntá el logo del hospital.',
        );
      }
      await service.guardarLogo(id, archivo.buffer);
      res.status(204).send();
    },

    async eliminarLogo(req: Request, res: Response): Promise<void> {
      const { id } = req.params as HospitalIdParams;
      await service.eliminarLogo(id);
      res.status(204).send();
    },
  };
}
