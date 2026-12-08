import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import {
  ROL_IA_LOTES,
  ROL_IA_REDACCION,
  type RequireRolAsignadoIA,
} from './ia.roles.middleware.js';
import type { AsistenteService } from './asistente.service.js';
import { consultarAsistenteBodySchema } from './asistente.schemas.js';
import { createIaController } from './ia.controller.js';
import type { ImagenLoteService } from './imagen-lote.service.js';
import { imagenLoteBodySchema } from './imagen-lote.schemas.js';
import type { IaService } from './ia.service.js';
import { redactarObservacionBodySchema } from './redaccion.schemas.js';
import type { RedaccionService } from './redaccion.service.js';
import { resumenBodySchema } from './resumen.schemas.js';
import type { ResumenService } from './resumen.service.js';
import { uploadImagenIA } from './upload.js';

export function createIaRouter(
  service: IaService,
  authenticate: RequestHandler,
  asistente: AsistenteService,
  redaccion: RedaccionService,
  imagenLote: ImagenLoteService,
  resumen: ResumenService,
  requirePermisosActivos: RequestHandler,
  requirePermiso: RequirePermiso,
  /** Roles asignados al usuario, resueltos en servidor (no rol activo). */
  requireRolAsignadoIA: RequireRolAsignadoIA,
  /** Acota la lectura al hospital del body, igual que `POST /lotes`. */
  requireHospital: RequestHandler,
  /** Exige rol de administración de farmacia, igual que `POST /lotes`. */
  requireAdmin: RequestHandler,
  /** Resuelve el actor del historial con el mismo alcance que su endpoint. */
  requireHistorialActor: RequestHandler,
): Router {
  const controller = createIaController(
    service,
    asistente,
    redaccion,
    imagenLote,
    resumen,
  );
  const router = Router();

  // Diagnostico del Hub: que modelo usa cada tarea, que capacidades estan
  // disponibles y cuanta cuota le queda al usuario. Sin contenido clinico.
  router.get('/ia/estado', authenticate, controller.estado);

  // El asistente no tiene permiso propio (`ia.*` no existe): responde segun los
  // permisos efectivos de la vista activa, que son los mismos que usa la nav.
  router.get(
    '/ia/rutas',
    authenticate,
    requirePermisosActivos,
    controller.rutas,
  );
  router.post(
    '/ia/asistente',
    authenticate,
    requirePermisosActivos,
    validateBody(consultarAsistenteBodySchema),
    controller.consultarAsistente,
  );

  // Redaccion: además del permiso de dominio que habilita atender turnos,
  // exige que la cuenta tenga `MEDICO` asignado (no basta el rol activo).
  // El hospital se resuelve desde la vista activa; el payload es solo texto.
  router.post(
    '/ia/redaccion',
    authenticate,
    requireRolAsignadoIA(ROL_IA_REDACCION),
    requirePermiso(['turnos.atender']),
    validateBody(redactarObservacionBodySchema),
    controller.redactar,
  );

  // Lectura de imagenes de lotes: mismos gates que `POST /lotes` (hospital,
  // administración y permiso `lotes.recibir`) más el rol `FARMACEUTA`
  // asignado. El multipart se parsea antes de validar para que `hospitalId`
  // pueda ser acotado, y el modelo se llama solo después de autorizar. Sin
  // escritura en BD.
  router.post(
    '/ia/lotes/imagen',
    authenticate,
    uploadImagenIA,
    validateBody(imagenLoteBodySchema),
    requireHospital,
    requireAdmin,
    requirePermiso(['lotes.recibir']),
    requireRolAsignadoIA(ROL_IA_LOTES),
    controller.leerImagenLote,
  );

  // Resumen clinico: pide el historial al dominio con el mismo actor y gate de
  // recepcion que la pantalla. El modelo nunca recibe ids ni permisos, y el
  // cliente solo manda paciente y hospital.
  router.post(
    '/ia/resumen',
    authenticate,
    validateBody(resumenBodySchema),
    requireHistorialActor,
    requirePermiso(['historial.ver']),
    controller.resumir,
  );

  return router;
}
