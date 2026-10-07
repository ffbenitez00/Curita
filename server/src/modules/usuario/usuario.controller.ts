import type { Request, Response } from 'express';

import type { Actor } from '../../middleware/authorize.js';
import type { UsuarioService } from './usuario.service.js';
import type {
  AgregarRolBody,
  ActualizarUsuarioBody,
  CrearUsuarioBody,
  ListarUsuariosQuery,
  UsuarioIdParams,
  UsuarioRolParams,
} from './usuario.schemas.js';

export function createUsuarioController(service: UsuarioService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarUsuariosQuery;
      const actor = res.locals.actor as Actor;
      const resultado = await service.listar(actor, query);
      res.json(resultado);
    },

    async obtener(req: Request, res: Response): Promise<void> {
      const { id } = req.params as UsuarioIdParams;
      const usuario = await service.obtener(id);
      if (!usuario) {
        res
          .status(404)
          .json({
            error: {
              code: 'USUARIO_NO_ENCONTRADO',
              message: 'El usuario no existe.',
            },
          });
        return;
      }
      res.json(usuario);
    },

    async crear(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as CrearUsuarioBody;
      const actor = res.locals.actor as Actor;

      const resultado = await service.crear(actor, {
        persona: {
          nombre: body.nombre,
          apellido: body.apellido,
          numeroDocumento: body.numeroDocumento,
          fechaNacimiento: body.fechaNacimiento ?? null,
          sexo: body.sexo,
          telefono: body.telefono ?? null,
          email: body.email,
          domicilio: body.domicilio ?? null,
        },
        password: body.password,
        roles: body.roles,
        matriculas: body.matriculas,
      });
      res.status(201).json(resultado);
    },

    async actualizar(req: Request, res: Response): Promise<void> {
      const { id } = req.params as UsuarioIdParams;
      const body = res.locals.body as ActualizarUsuarioBody;
      const actor = res.locals.actor as Actor;

      await service.actualizar(actor, id, {
        persona: {
          nombre: body.nombre,
          apellido: body.apellido,
          telefono: body.telefono,
          email: body.email,
          domicilio: body.domicilio,
        },
      });
      res.status(204).send();
    },

    async agregarRol(req: Request, res: Response): Promise<void> {
      const { id } = req.params as UsuarioIdParams;
      const body = res.locals.body as AgregarRolBody;
      const actor = res.locals.actor as Actor;

      await service.agregarRol(actor, id, body);
      res.status(204).send();
    },

    async quitarRol(req: Request, res: Response): Promise<void> {
      const { id, idRol } = req.params as UsuarioRolParams;
      const actor = res.locals.actor as Actor;

      // El hospital se pasa en el query para roles globales, o se usa el del actor
      const idHospital = actor.idHospitalActivo;

      await service.quitarRol(actor, id, idRol, idHospital);
      res.status(204).send();
    },

    async darDeBaja(req: Request, res: Response): Promise<void> {
      const { id } = req.params as UsuarioIdParams;
      const actor = res.locals.actor as Actor;

      await service.darDeBaja(actor, id);
      res.status(204).send();
    },

    async reactivar(req: Request, res: Response): Promise<void> {
      const { id } = req.params as UsuarioIdParams;
      const actor = res.locals.actor as Actor;

      await service.reactivar(actor, id);
      res.status(204).send();
    },
  };
}
