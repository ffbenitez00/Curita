import type { RequestHandler, Response } from 'express';

import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import type { AsistenteService } from './asistente.service.js';
import { descriptorIA } from './auditoria.js';
import type { ConsultarAsistenteBody } from './asistente.schemas.js';
import { formulariosPermitidos } from './formularios.js';
import type { ImagenLoteService } from './imagen-lote.service.js';
import type { IaService } from './ia.service.js';
import type { RedactarObservacionBody } from './redaccion.schemas.js';
import type { RedaccionService } from './redaccion.service.js';
import type { ResumenBody } from './resumen.schemas.js';
import type { ResumenService } from './resumen.service.js';
import { rutasPermitidas } from './rutas.js';
import { validarImagenSubida } from './upload.js';

function usuarioIdDe(res: Response): string {
  const auth = res.locals.auth as { usuarioId?: string } | undefined;
  if (!auth?.usuarioId) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.');
  }
  return auth.usuarioId;
}

/** Unico origen de permisos: lo que publico el middleware de vista activa. */
function permisosDe(res: Response): string[] {
  const permisos = res.locals.permisos;
  return Array.isArray(permisos)
    ? permisos.filter((nombre): nombre is string => typeof nombre === 'string')
    : [];
}

/** Rol de la vista activa, resuelto por el middleware de autenticación. */
function rolDe(res: Response): string | null {
  const vista = res.locals.vistaActiva as { rolNombre?: string } | undefined;
  return typeof vista?.rolNombre === 'string' ? vista.rolNombre : null;
}

/**
 * Roles asignados publicados por `createRequirePermisosActivos`. Solo el
 * servidor conoce esta información; el cliente nunca envía roles ni permisos.
 */
function rolesAsignadosDe(res: Response): {
  rolNombre: string;
  idVista: string;
  permisos: string[];
}[] {
  const roles = res.locals.rolesAsignadosIA;
  if (!Array.isArray(roles)) return [];
  return roles.flatMap((rol) => {
    if (typeof rol !== 'object' || rol === null) return [];
    const rolNombre = (rol as { rolNombre?: unknown }).rolNombre;
    const idVista = (rol as { idVista?: unknown }).idVista;
    const permisos = (rol as { permisos?: unknown }).permisos;
    if (typeof rolNombre !== 'string' || typeof idVista !== 'string') {
      return [];
    }
    return [
      {
        rolNombre,
        idVista,
        permisos: Array.isArray(permisos)
          ? permisos.filter(
              (permiso): permiso is string => typeof permiso === 'string',
            )
          : [],
      },
    ];
  });
}

export function createIaController(
  ia: IaService,
  asistente: AsistenteService,
  redaccion: RedaccionService,
  imagenLote: ImagenLoteService,
  resumen: ResumenService,
) {
  const estado: RequestHandler = (_req, res) => {
    res.json(ia.estado(usuarioIdDe(res)));
  };

  /** Catalogo filtrado: el cliente no decide que enlaces puede mostrar. */
  const rutas: RequestHandler = (_req, res) => {
    const permisos = permisosDe(res);
    const rol = rolDe(res);
    res.json({
      rutas: rutasPermitidas(permisos, rol),
      formularios: formulariosPermitidos(permisos, rol),
    });
  };

  const consultarAsistente: RequestHandler = async (_req, res, next) => {
    const usuarioId = usuarioIdDe(res);
    const permisos = permisosDe(res);
    const {
      pregunta,
      formularioId,
      campoPendiente,
      camposPendientes,
      estadoFormulario,
      historial,
    } = res.locals.body as ConsultarAsistenteBody;

    res.locals.auditoria = descriptorIA({
      tarea: 'asistente',
      accion: 'consultar',
      exito: true,
      duracionMs: 0,
    });

    try {
      const resultado = await asistente.consultar({
        usuarioId,
        permisos,
        rol: rolDe(res),
        pregunta,
        formularioId,
        campoPendiente,
        camposPendientes,
        estadoFormulario,
        historial,
        rolesAsignados: rolesAsignadosDe(res),
        idVistaActiva:
          typeof res.locals.idVistaActivaIA === 'string'
            ? res.locals.idVistaActivaIA
            : null,
      });

      res.locals.auditoria = descriptorIA({
        tarea: 'asistente',
        accion: 'consultar',
        exito: true,
        duracionMs: resultado.duracionMs,
        modelo: resultado.modelo,
        consumoEntrada: resultado.uso.tokensEntrada,
        consumoSalida: resultado.uso.tokensSalida,
      });

      res.json({
        respuesta: resultado.respuesta,
        rutas: resultado.rutas,
        campos: resultado.campos,
        faltan: resultado.faltan,
        formularioSugerido: resultado.formularioSugerido,
        accion: resultado.accion,
        normalizaciones: resultado.normalizaciones,
      });
    } catch (error) {
      res.locals.auditoria = descriptorIA({
        tarea: 'asistente',
        accion: 'consultar',
        exito: false,
        duracionMs: 0,
      });
      next(error);
    }
  };

  /**
   * La propuesta se devuelve aparte: el controller no escribe el texto original
   * ni registra su contenido en la bitácora. El cliente decide si la aplica.
   */
  const redactar: RequestHandler = async (_req, res, next) => {
    const usuarioId = usuarioIdDe(res);
    const { observacion } = res.locals.body as RedactarObservacionBody;

    res.locals.auditoria = descriptorIA({
      tarea: 'redaccion',
      accion: 'generar',
      exito: true,
      duracionMs: 0,
    });

    try {
      const resultado = await redaccion.redactar({ usuarioId, observacion });
      res.locals.auditoria = descriptorIA({
        tarea: 'redaccion',
        accion: 'generar',
        exito: true,
        duracionMs: resultado.duracionMs,
        modelo: resultado.modelo,
        consumoEntrada: resultado.uso.tokensEntrada,
        consumoSalida: resultado.uso.tokensSalida,
      });
      res.json({ propuesta: resultado.propuesta });
    } catch (error) {
      res.locals.auditoria = descriptorIA({
        tarea: 'redaccion',
        accion: 'generar',
        exito: false,
        duracionMs: 0,
      });
      next(error);
    }
  };

  /**
   * La imagen se valida por su firma real y se envía al Hub como dato. El
   * hospital del body solo se usó para acotar el alcance en los middlewares:
   * no viaja al modelo ni se guarda. Los campos devueltos son una propuesta
   * para revisar; el alta la hace `POST /lotes` tras confirmación explícita.
   */
  const leerImagenLote: RequestHandler = async (req, res, next) => {
    const usuarioId = usuarioIdDe(res);

    res.locals.auditoria = descriptorIA({
      tarea: 'imagen',
      accion: 'generar',
      exito: true,
      duracionMs: 0,
    });

    try {
      const imagen = validarImagenSubida(req.file);
      const resultado = await imagenLote.extraer({
        usuarioId,
        imagen: {
          base64: imagen.buffer.toString('base64'),
          mime: imagen.mime,
        },
      });
      res.locals.auditoria = descriptorIA({
        tarea: 'imagen',
        accion: 'generar',
        exito: true,
        duracionMs: resultado.duracionMs,
        modelo: resultado.modelo,
        consumoEntrada: resultado.uso.tokensEntrada,
        consumoSalida: resultado.uso.tokensSalida,
      });
      res.json({ campos: resultado.campos });
    } catch (error) {
      res.locals.auditoria = descriptorIA({
        tarea: 'imagen',
        accion: 'generar',
        exito: false,
        duracionMs: 0,
      });
      next(error);
    }
  };

  /**
   * El resumen se arma en el servidor a partir del historial real: el cliente
   * solo envía paciente y hospital. El gate de recepción lo aplica el dominio
   * del historial; acá solo se auditan metadatos (nunca categorías ni datos
   * clínicos) y se devuelven las categorías como ayuda de lectura.
   */
  const resumir: RequestHandler = async (_req, res, next) => {
    const usuarioId = usuarioIdDe(res);
    const { pacienteId } = res.locals.body as ResumenBody;
    const actor = res.locals.actor as ActorHospital | undefined;

    if (!actor) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'No tenés autorización para realizar esta operación.',
        ),
      );
      return;
    }

    res.locals.auditoria = descriptorIA({
      tarea: 'resumen',
      accion: 'generar',
      exito: true,
      duracionMs: 0,
    });

    try {
      const resultado = await resumen.resumir({
        usuarioId,
        actor,
        pacienteId,
      });
      res.locals.auditoria = descriptorIA({
        tarea: 'resumen',
        accion: 'generar',
        exito: true,
        duracionMs: resultado.duracionMs,
        modelo: resultado.modelo,
        consumoEntrada: resultado.uso.tokensEntrada,
        consumoSalida: resultado.uso.tokensSalida,
      });
      res.json({ categorias: resultado.categorias });
    } catch (error) {
      res.locals.auditoria = descriptorIA({
        tarea: 'resumen',
        accion: 'generar',
        exito: false,
        duracionMs: 0,
      });
      next(error);
    }
  };

  return {
    estado,
    rutas,
    consultarAsistente,
    redactar,
    leerImagenLote,
    resumir,
  };
}
