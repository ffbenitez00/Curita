import type { Request, RequestHandler, Response } from 'express';

import type { ActorHospital } from '../lib/auth-context.js';
import type { AuditoriaService } from '../modules/auditoria/auditoria.service.js';

export type AuditoriaDescriptor = {
  modulo: string;
  accion: string;
  entidad?: string | null;
  idEntidad?: string | null;
  descripcion: string;
  datos?: Record<string, unknown> | null;
};

const ENTIDADES: Record<string, string> = {
  estudios: 'estudio',
  condiciones: 'condicion',
  farmacos: 'farmaco',
  personas: 'persona',
  pacientes: 'paciente',
  usuarios: 'usuario',
  hospitales: 'hospital',
  turnos: 'turno',
  profesionales: 'profesional',
  especialidades: 'especialidad',
  lotes: 'lote',
  recetas: 'receta',
  historial: 'historial',
  roles: 'rol',
  permisos: 'permiso',
  auditoria: 'auditoria',
  dashboard: 'dashboard',
  // Red de seguridad: el Hub de IA siempre escribe un descriptor propio
  // (`res.locals.auditoria`) con tarea, modelo y tokens, nunca con contenido.
  ia: 'ia',
};

const ETIQUETAS: Record<string, string> = {
  crear: 'Creó',
  actualizar: 'Actualizó',
  eliminar: 'Eliminó',
  dar_de_baja: 'Dio de baja',
  cambiar_estado: 'Cambió el estado de',
  descargar_adjunto: 'Descargó un adjunto de',
};

function primerSegmento(req: Request): string[] {
  return req.path.split('/').filter(Boolean);
}

function esUuid(valor: string | undefined): boolean {
  return Boolean(
    valor &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      valor,
    ),
  );
}

function descriptorGenerico(req: Request): AuditoriaDescriptor | undefined {
  if (
    req.method === 'GET' ||
    req.method === 'HEAD' ||
    req.method === 'OPTIONS'
  ) {
    return undefined;
  }
  if (req.path.startsWith('/auth')) return undefined;

  const segmentos = primerSegmento(req);
  const recurso = segmentos[0];
  if (!recurso || !ENTIDADES[recurso]) return undefined;
  if (recurso === 'auditoria') return undefined;

  const entidad = ENTIDADES[recurso];
  let accion = 'actualizar';
  if (req.method === 'POST') accion = 'crear';
  if (req.method === 'DELETE') accion = 'eliminar';

  const idEntidad = esUuid(segmentos[1]) ? segmentos[1] : null;
  return {
    modulo: recurso,
    accion,
    entidad,
    idEntidad,
    descripcion: `${ETIQUETAS[accion] ?? 'Modificó'} ${entidad}.`,
  };
}

function contexto(_req: Request, res: Response) {
  const actor = res.locals.actor as ActorHospital | undefined;
  const vista = res.locals.vistaActiva as
    { idHospital: string | null; rolNombre: string } | undefined;
  const auth = res.locals.auth as { usuarioId?: string } | undefined;

  return {
    idUsuario: actor?.usuarioId ?? auth?.usuarioId ?? null,
    idHospital: actor?.idHospitalActivo ?? vista?.idHospital ?? null,
    rol: vista?.rolNombre ?? actor?.roles[0] ?? null,
  };
}

function ipDe(req: Request): string | null {
  return req.ip || req.socket.remoteAddress || null;
}

/**
 * Middleware de bitacora. No bloquea la respuesta: escucha `finish` y persiste
 * solo operaciones exitosas. Los controllers pueden pisar la descripcion
 * dejando `res.locals.auditoria` (por ejemplo, descargas, que son GET).
 */
export function createAuditoriaMiddleware(
  service: AuditoriaService,
): RequestHandler {
  return (req, res, next) => {
    if (req.method === 'OPTIONS') {
      next();
      return;
    }

    res.on('finish', () => {
      if (res.statusCode < 200 || res.statusCode >= 400) return;
      const descriptor =
        (res.locals.auditoria as AuditoriaDescriptor | undefined) ??
        descriptorGenerico(req);
      if (!descriptor) return;

      const { idUsuario, idHospital, rol } = contexto(req, res);
      void service
        .registrar({
          idUsuario,
          idHospital,
          rol,
          modulo: descriptor.modulo,
          accion: descriptor.accion,
          entidad: descriptor.entidad ?? null,
          idEntidad: descriptor.idEntidad ?? null,
          descripcion: descriptor.descripcion,
          datos: descriptor.datos ?? null,
          ip: ipDe(req),
          userAgent: req.header('user-agent') ?? null,
        })
        .catch((error) => {
          console.error('[auditoria]', error);
        });
    });

    next();
  };
}
