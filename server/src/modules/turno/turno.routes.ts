import { Router, type RequestHandler } from 'express';

import {
  createRequirePermisoPorEstado,
  type RequirePermiso,
} from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createTurnoController } from './turno.controller.js';
import {
  actualizarConsultorioBodySchema,
  asignarTurnoManualBodySchema,
  bajaTurnosBodySchema,
  cancelarSolicitudTurnoBodySchema,
  crearConsultorioBodySchema,
  crearTandaBodySchema,
  crearTurnoBodySchema,
  consultoriosQuerySchema,
  listarTurnosQuerySchema,
  listarVisitasQuerySchema,
  marcarAusentesBodySchema,
  publicarTurnosBodySchema,
  registrarEstadoTurnoBodySchema,
  registrarVisitaBodySchema,
  salaEsperaQuerySchema,
  solicitarTurnoBodySchema,
  turnoIdParamsSchema,
  turnoQuerySchema,
} from './turno.schemas.js';
import type { TurnoService } from './turno.service.js';

/**
 * Permiso que exige cada estado destino del turno:
 *
 * - `en_espera`: el paciente llego a recepcion y espera (`turnos.recepcionar`).
 * - `cancelado`: cancelacion (`turnos.cancelar`).
 * - El resto de la maquina de estados es ejecutar la atencion
 *   (`turnos.atender`): avanzar a `en_atencion`, finalizar o devolver.
 */
const PERMISO_POR_ESTADO_TURNO: Record<string, string> = {
  en_espera: 'turnos.recepcionar',
  cancelado: 'turnos.cancelar',
  disponible: 'turnos.atender',
  solicitado: 'turnos.atender',
  en_atencion: 'turnos.atender',
  atendido: 'turnos.atender',
};

export function createTurnoRouter(
  service: TurnoService,
  authenticate: RequestHandler,
  /** Middleware que acota la operacion al hospital indicado en query o body. */
  requireHospital: RequestHandler,
  /** Middleware que exige un rol de administracion del hospital. */
  requireAdmin: RequestHandler,
  /** Middleware que exige un rol que puede mover el turno de estado. */
  requireEstado: RequestHandler,
  /** Middleware que exige un rol que puede registrar la visita clinica. */
  requireVisita: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createTurnoController(service);
  const router = Router();
  const requirePermisoEstado = createRequirePermisoPorEstado(
    requirePermiso,
    PERMISO_POR_ESTADO_TURNO,
  );

  // Historico de visitas por paciente o por turno. No lleva alcance de hospital:
  // el permiso `atenciones.ver` es el que habilita el historico operativo.
  router.get(
    '/visitas',
    authenticate,
    validateQuery(listarVisitasQuerySchema),
    requirePermiso(['atenciones.ver']),
    controller.listarVisitas,
  );

  // El orden importa: la validacion va antes de la autorizacion para que un
  // query mal formado devuelva 400 y no 403. Los middlewares de hospital leen
  // el campo ya validado, y por eso `validateBody` precede a `requireHospital`.
  // El permiso va despues del rol: el area la define el rol, la operacion
  // concreta el permiso, y ambos tienen que pasar.
  router.get(
    '/turnos',
    authenticate,
    validateQuery(listarTurnosQuerySchema),
    requireHospital,
    requirePermiso(['turnos.ver']),
    controller.listar,
  );
  // Sala de espera del médico: sus propios turnos del día en `en_espera` y
  // `en_atencion`. Va antes de `/turnos/:id` para que `sala-espera` no se
  // valide como UUID.
  router.get(
    '/turnos/sala-espera',
    authenticate,
    validateQuery(salaEsperaQuerySchema),
    requireEstado,
    requirePermiso(['turnos.atender']),
    controller.listarSalaEspera,
  );
  // Catálogo de la tanda (médicos y especialidades). Va antes de `/turnos/:id`
  // y se gatea con `turnos.programar` para que recepción lo cargue sin depender
  // de `usuarios.ver` ni `profesionales.ver`.
  router.get(
    '/turnos/catalogo-tanda',
    authenticate,
    validateQuery(turnoQuerySchema),
    requireHospital,
    requirePermiso(['turnos.programar']),
    controller.listarCatalogoTanda,
  );
  // Detalle para el calendario y el comprobante.
  router.get(
    '/turnos/:id',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateQuery(turnoQuerySchema),
    requireHospital,
    requirePermiso(['turnos.ver']),
    controller.obtener,
  );
  // Asignacion manual desde recepcion: entrega un turno libre a un paciente
  // registrado. El alta previa de la persona se hace en `POST /personas`.
  router.post(
    '/turnos/manual',
    authenticate,
    validateBody(asignarTurnoManualBodySchema),
    requireHospital,
    requirePermiso(['turnos.asignar']),
    controller.asignarManual,
  );
  // Programar un turno nuevo (cargar medico, franja y consultorio).
  router.post(
    '/turnos',
    authenticate,
    validateBody(crearTurnoBodySchema),
    requireHospital,
    requirePermiso(['turnos.programar']),
    controller.crear,
  );
  // Programacion masiva por dias de la semana y franja horaria.
  router.post(
    '/turnos/tandas',
    authenticate,
    validateBody(crearTandaBodySchema),
    requireHospital,
    requirePermiso(['turnos.programar']),
    controller.crearTanda,
  );
  // Reasignar el consultorio de un turno habilitado.
  router.patch(
    '/turnos/:id/consultorio',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(actualizarConsultorioBodySchema),
    requireHospital,
    requirePermiso(['turnos.gestionar']),
    controller.actualizarConsultorio,
  );
  // Baja multiple de turnos habilitados.
  router.post(
    '/turnos/bajas',
    authenticate,
    validateBody(bajaTurnosBodySchema),
    requireHospital,
    requirePermiso(['turnos.gestionar']),
    controller.darDeBaja,
  );
  // Publicacion multiple: solo los turnos inactivos pasan a disponible. Los
  // demas se omiten para no republicar turnos tomados o dados de baja.
  router.post(
    '/turnos/publicar',
    authenticate,
    validateBody(publicarTurnosBodySchema),
    requireHospital,
    requirePermiso(['turnos.gestionar']),
    controller.publicarTurnos,
  );
  // Cierre masivo por ausencia desde recepción: solo los turnos `solicitado`
  // de la fecha que ya superaron la tolerancia pasan a `ausente`.
  router.post(
    '/turnos/ausentes',
    authenticate,
    validateBody(marcarAusentesBodySchema),
    requireHospital,
    requirePermiso(['turnos.recepcionar']),
    controller.marcarAusentes,
  );
  // Reserva del portal del paciente: la ruta valida que el paciente sea el
  // actor, y el service vuelve a comprobarlo.
  router.post(
    '/turnos/:id/solicitar',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(solicitarTurnoBodySchema),
    requireHospital,
    requirePermiso(['turnos.solicitar']),
    controller.solicitar,
  );
  // Cancelación del paciente: libera su propia solicitud y el turno vuelve a
  // quedar disponible. El service valida que el actor sea el paciente vigente.
  router.post(
    '/turnos/:id/cancelar',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(cancelarSolicitudTurnoBodySchema),
    requireHospital,
    requirePermiso(['turnos.cancelar']),
    controller.cancelarSolicitud,
  );
  // `requirePermisoEstado` lee el estado destino del body ya validado, asi que
  // va despues de `validateBody` y despues del gate de rol.
  router.post(
    '/turnos/:id/estados',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(registrarEstadoTurnoBodySchema),
    requireEstado,
    requirePermisoEstado,
    controller.registrarEstado,
  );
  router.post(
    '/turnos/:id/visitas',
    authenticate,
    validateParams(turnoIdParamsSchema),
    validateBody(registrarVisitaBodySchema),
    requireVisita,
    requirePermiso(['turnos.atender']),
    controller.registrarVisita,
  );
  router.get(
    '/consultorios',
    authenticate,
    validateQuery(consultoriosQuerySchema),
    requireHospital,
    requirePermiso(['turnos.ver']),
    controller.listarConsultorios,
  );
  router.post(
    '/consultorios',
    authenticate,
    validateBody(crearConsultorioBodySchema),
    requireHospital,
    // Crear consultorios es administracion del hospital: el alcance ya lo
    // verifico `requireHospital`, esto exige el rol. No tiene permiso propio
    // en el catalogo; `turnos.gestionar` seria el candidato si hace falta.
    requireAdmin,
    controller.crearConsultorio,
  );

  return router;
}
