import type { Request, Response } from 'express';

import type { Actor } from '../../middleware/authorize.js';
import { limpiarTemporales, type ArchivoSubido } from './estudio.archivos.js';
import type { EstudioService } from './estudio.service.js';
import type {
  ActualizarEstudioBody,
  CrearEstudioBody,
  ListarEstudiosQuery,
  RegistrarEstadoEstudioBody,
} from './estudio.schemas.js';

type ArchivosRequest = Request & {
  files?: Array<{
    path: string;
    originalname: string;
    size: number;
    mimetype?: string;
  }>;
};

function archivosDe(req: Request): ArchivoSubido[] {
  const files = (req as ArchivosRequest).files ?? [];
  return files.map((archivo) => ({
    path: archivo.path,
    originalname: archivo.originalname,
    size: archivo.size,
    mimetype: archivo.mimetype,
  }));
}

function nombreDescarga(nombre: string): string {
  return nombre.replace(/["\r\n]/g, '_');
}

export function createEstudioController(service: EstudioService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarEstudiosQuery;
      const actor = res.locals.actor as Actor;
      const resultado = await service.listar(actor, {
        idPaciente: query.idPaciente,
        idHospital: query.idHospital,
        estado: query.estado,
        numeroDocumento: query.numeroDocumento,
        search: query.q,
        idCondicion: query.idCondicion,
        fechaDesde: query.fechaDesde,
        fechaHasta: query.fechaHasta,
        orden: query.orden,
        direccion: query.direccion,
        limit: query.porPagina,
        offset: (query.pagina - 1) * query.porPagina,
      });
      res.json(resultado);
    },

    async listarCondiciones(_req: Request, res: Response): Promise<void> {
      const condiciones = await service.listarCondicionesActivas();
      res.json(condiciones);
    },

    async obtener(req: Request, res: Response): Promise<void> {
      const actor = res.locals.actor as Actor;
      const resultado = await service.obtener(actor, req.params.id as string);
      res.json(resultado);
    },

    async crear(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearEstudioBody;
      const actor = res.locals.actor as Actor;
      const archivos = archivosDe(req);
      try {
        const resultado = await service.crear(actor, body, archivos);
        res.locals.auditoria = {
          modulo: 'estudios',
          accion: 'crear',
          entidad: 'estudio',
          idEntidad: resultado.id,
          descripcion: `Creó el estudio "${body.descripcion}".`,
          datos: {
            idPaciente: body.idPaciente ?? actor.idPersona,
            condiciones: body.idCondiciones.length,
            archivos: archivos.length,
          },
        };
        res.status(201).json(resultado);
      } finally {
        await limpiarTemporales(archivos);
      }
    },

    async actualizar(req: Request, res: Response): Promise<void> {
      const body = res.locals.body as ActualizarEstudioBody;
      const actor = res.locals.actor as Actor;
      const archivos = archivosDe(req);
      const idEstudio = req.params.id as string;
      try {
        const resultado = await service.actualizar(
          actor,
          idEstudio,
          body,
          archivos,
        );
        res.locals.auditoria = {
          modulo: 'estudios',
          accion: 'actualizar',
          entidad: 'estudio',
          idEntidad: idEstudio,
          descripcion: 'Actualizó un estudio.',
          datos: {
            campos: Object.keys(body).filter(
              (campo) =>
                body[campo as keyof ActualizarEstudioBody] !== undefined,
            ),
            archivos: archivos.length,
          },
        };
        res.json(resultado);
      } finally {
        await limpiarTemporales(archivos);
      }
    },

    async eliminar(req: Request, res: Response): Promise<void> {
      const actor = res.locals.actor as Actor;
      const idEstudio = req.params.id as string;
      await service.eliminar(actor, idEstudio);
      res.locals.auditoria = {
        modulo: 'estudios',
        accion: 'eliminar',
        entidad: 'estudio',
        idEntidad: idEstudio,
        descripcion: 'Eliminó un estudio pendiente.',
      };
      res.status(204).send();
    },

    async descargarAdjunto(req: Request, res: Response): Promise<void> {
      const actor = res.locals.actor as Actor;
      const idEstudio = req.params.id as string;
      const idAdjunto = req.params.idAdjunto as string;
      const descarga = await service.descargarAdjunto(
        actor,
        idEstudio,
        idAdjunto,
      );
      res.locals.auditoria = {
        modulo: 'estudios',
        accion: 'descargar_adjunto',
        entidad: 'estudio',
        idEntidad: idEstudio,
        descripcion: `Descargó el adjunto "${descarga.nombreOriginal}".`,
        datos: { idAdjunto },
      };
      res.setHeader('Content-Type', descarga.mime);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${nombreDescarga(descarga.nombreOriginal)}"; filename*=UTF-8''${encodeURIComponent(descarga.nombreOriginal)}`,
      );
      res.setHeader('Content-Length', String(descarga.tamano));
      res.sendFile(descarga.ruta);
    },

    async registrarEstado(req: Request, res: Response): Promise<void> {
      const idEstudio = req.params.id as string;
      const body = res.locals.body as RegistrarEstadoEstudioBody;
      const actor = res.locals.actor as Actor;
      const resultado = await service.registrarEstado({
        idEstudio,
        estado: body.estado,
        idUsuario: actor.usuarioId,
        observacion: body.observacion,
      });
      res.locals.auditoria = {
        modulo: 'estudios',
        accion: 'cambiar_estado',
        entidad: 'estudio',
        idEntidad: idEstudio,
        descripcion: `Cambió el estado del estudio a "${body.estado}".`,
        datos: { estado: body.estado, observacion: body.observacion ?? null },
      };
      res.status(201).json(resultado);
    },

    async obtenerEstadoActual(req: Request, res: Response): Promise<void> {
      const actor = res.locals.actor as Actor;
      const resultado = await service.obtenerEstadoActual(
        actor,
        req.params.id as string,
      );
      res.json(resultado);
    },
  };
}
