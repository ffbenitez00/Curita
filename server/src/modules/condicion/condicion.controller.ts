import type { Request, Response } from 'express';

import { AppError } from '../../lib/http-error.js';
import type { ContextoCondicion } from './condicion.repository.js';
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

function contextoDe(res: Response): ContextoCondicion {
  const auth = res.locals.auth as { usuarioId?: string } | undefined;
  const vista = res.locals.vistaActiva as
    { idHospital: string | null } | undefined;
  if (!auth?.usuarioId) {
    throw new AppError(401, 'NO_AUTENTICADO', 'Iniciá sesión nuevamente.');
  }
  return {
    idUsuario: auth.usuarioId,
    idHospital: vista?.idHospital ?? null,
  };
}

export function createCondicionController(service: CondicionService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const condiciones = await service.listar();
      res.json(condiciones);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearCondicionBody;
      const resultado = await service.crear(body, contextoDe(res));
      res.locals.auditoria = {
        modulo: 'condiciones',
        accion: 'crear',
        entidad: 'condicion',
        idEntidad: resultado.id,
        descripcion: `Creó la condición "${body.nombre}".`,
      };
      res.status(201).json(resultado);
    },

    async editar(req: Request, res: Response): Promise<void> {
      const { id } = req.params as CondicionIdParams;
      const body = res.locals.body as EditarCondicionBody;
      await service.editar(id, body, contextoDe(res));
      res.locals.auditoria = {
        modulo: 'condiciones',
        accion: 'actualizar',
        entidad: 'condicion',
        idEntidad: id,
        descripcion: 'Actualizó una condición.',
        datos: { campos: Object.keys(body) },
      };
      res.status(204).send();
    },

    async darDeBaja(req: Request, res: Response): Promise<void> {
      const { id } = req.params as CondicionIdParams;
      await service.darDeBaja(id, contextoDe(res));
      res.locals.auditoria = {
        modulo: 'condiciones',
        accion: 'dar_de_baja',
        entidad: 'condicion',
        idEntidad: id,
        descripcion: 'Dio de baja una condición.',
      };
      res.status(204).send();
    },

    async agregarContraindicadoEn(req: Request, res: Response): Promise<void> {
      const { id } = req.params as CondicionIdParams;
      const body = res.locals.body as ContraindicadoEnBody;
      const resultado = await service.agregarContraindicadoEn(
        id,
        body,
        contextoDe(res),
      );
      res.locals.auditoria = {
        modulo: 'condiciones',
        accion: 'agregar_contraindicacion',
        entidad: 'condicion',
        idEntidad: id,
        descripcion: 'Agregó una contraindicación a una condición.',
        datos: { idFarmaco: body.idFarmaco },
      };
      res.status(201).json(resultado);
    },

    async quitarContraindicadoEn(req: Request, res: Response): Promise<void> {
      const { id, idContraindicado } = req.params as ContraindicadoEnParams;
      await service.quitarContraindicadoEn(
        id,
        idContraindicado,
        contextoDe(res),
      );
      res.locals.auditoria = {
        modulo: 'condiciones',
        accion: 'quitar_contraindicacion',
        entidad: 'condicion',
        idEntidad: id,
        descripcion: 'Quitó una contraindicación de una condición.',
        datos: { idFarmaco: idContraindicado },
      };
      res.status(204).send();
    },

    async agregarContraindicadoCon(req: Request, res: Response): Promise<void> {
      const { id } = req.params as FarmacoContraindicadoParams;
      const body = res.locals.body as ContraindicadoConBody;
      const resultado = await service.agregarContraindicadoCon(id, body);
      res.locals.auditoria = {
        modulo: 'condiciones',
        accion: 'agregar_contraindicacion_farmaco',
        entidad: 'farmaco',
        idEntidad: id,
        descripcion: 'Agregó una contraindicación entre fármacos.',
        datos: { idRelacionado: body.idRelacionado },
      };
      res.status(201).json(resultado);
    },

    async quitarContraindicadoCon(req: Request, res: Response): Promise<void> {
      const { id, idRelacionado } = req.params as FarmacoRelacionadoParams;
      await service.quitarContraindicadoCon(id, idRelacionado);
      res.locals.auditoria = {
        modulo: 'condiciones',
        accion: 'quitar_contraindicacion_farmaco',
        entidad: 'farmaco',
        idEntidad: id,
        descripcion: 'Quitó una contraindicación entre fármacos.',
        datos: { idRelacionado },
      };
      res.status(204).send();
    },
  };
}
