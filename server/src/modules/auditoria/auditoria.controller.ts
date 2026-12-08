import type { Request, Response } from 'express';

import type { Actor } from '../../middleware/authorize.js';
import type { ListarAuditoriaQuery } from './auditoria.schemas.js';
import type { AuditoriaService } from './auditoria.service.js';

export function createAuditoriaController(service: AuditoriaService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarAuditoriaQuery;
      const actor = res.locals.actor as Actor;
      const resultado = await service.listar(actor, {
        idHospital: query.idHospital,
        idUsuario: query.idUsuario,
        modulo: query.modulo,
        accion: query.accion,
        entidad: query.entidad,
        idEntidad: query.idEntidad,
        search: query.q,
        fechaDesde: query.fechaDesde,
        fechaHasta: query.fechaHasta,
        orden: query.orden,
        direccion: query.direccion,
        limit: query.porPagina,
        offset: (query.pagina - 1) * query.porPagina,
      });
      res.json(resultado);
    },

    async obtener(req: Request, res: Response): Promise<void> {
      const actor = res.locals.actor as Actor;
      const resultado = await service.obtener(actor, req.params.id as string);
      res.json(resultado);
    },
  };
}
