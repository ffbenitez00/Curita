import { Router } from 'express';
import type { RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { ROLES } from '../rol/rol.constants.js';
import { createPacienteController } from './paciente.controller.js';
import {
  actualizarPacienteBodySchema,
  crearPacienteBodySchema,
  crearPersonaBodySchema,
  disponibilidadPacienteQuerySchema,
  listarPacientesQuerySchema,
  pacienteIdParamsSchema,
} from './paciente.schemas.js';
import type { PacienteService } from './paciente.service.js';

/**
 * Roles que abren la vista "Pacientes". Es la misma lista que declara la nav
 * del cliente: `pacientes.ver` tambien lo necesita el portal para su propia
 * ficha, pero el catalogo de pacientes es una vista de staff.
 */
const ROLES_PACIENTES = [
  ROLES.SUPER_ADMIN,
  ROLES.HOSPITAL_ADMIN,
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.RECEPCIONISTA,
  ROLES.FARMACEUTA,
  ROLES.AUDITOR,
];

export function createPacienteRouter(
  service: PacienteService,
  authenticate: RequestHandler,
  /** Middleware del portal: resuelve el actor y lo acota a su propia ficha. */
  requirePropio: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createPacienteController(service);

  const router = Router();

  // Listado global de pacientes: la ficha es un registro medico y no esta
  // atada a un hospital (el catalogo no tiene `pacientes.ver_todos`).
  router.get(
    '/pacientes',
    authenticate,
    requirePermiso(['pacientes.ver'], ROLES_PACIENTES),
    validateQuery(listarPacientesQuerySchema),
    controller.listar,
  );
  // Portal del paciente: su propia ficha, sin id enviado por el cliente. Va
  // antes de `/:idPersona` para que "mio" no se interprete como un id.
  router.get(
    '/pacientes/mio',
    authenticate,
    requirePropio,
    requirePermiso(['pacientes.propio']),
    controller.obtenerPropio,
  );
  // DNI-primero: antes de `/:idPersona` para que "disponibilidad" no sea un id.
  router.get(
    '/pacientes/disponibilidad',
    authenticate,
    requirePermiso(['pacientes.ver'], ROLES_PACIENTES),
    validateQuery(disponibilidadPacienteQuerySchema),
    controller.disponibilidad,
  );
  router.get(
    '/pacientes/:idPersona',
    authenticate,
    requirePermiso(['pacientes.ver'], ROLES_PACIENTES),
    validateParams(pacienteIdParamsSchema),
    controller.obtener,
  );
  // Motor de condiciones: solo las respaldadas por un estudio aceptado. Es una
  // lectura de la ficha, sin alcance por hospital de origen.
  router.get(
    '/pacientes/:idPersona/condiciones',
    authenticate,
    requirePermiso(['pacientes.ver'], ROLES_PACIENTES),
    validateParams(pacienteIdParamsSchema),
    controller.condiciones,
  );
  // Alta rapida de persona desde recepcion: no crea usuario ni requiere el
  // permiso de gestion de pacientes, solo el de alta en el flujo de turnos.
  router.post(
    '/personas',
    authenticate,
    validateBody(crearPersonaBodySchema),
    requirePermiso(['pacientes.crear']),
    controller.crearPersona,
  );
  // El body se valida antes del permiso para que un body invalido devuelva
  // 400 y no 403 (orden documentado en `farmaco.routes`).
  router.post(
    '/pacientes',
    authenticate,
    validateBody(crearPacienteBodySchema),
    requirePermiso(['pacientes.gestionar']),
    controller.crear,
  );
  // Edicion de la ficha: el documento no se toca (es inmutable); el resto de
  // los datos de persona y la obra social se actualizan.
  router.patch(
    '/pacientes/:idPersona',
    authenticate,
    validateParams(pacienteIdParamsSchema),
    validateBody(actualizarPacienteBodySchema),
    requirePermiso(['pacientes.gestionar']),
    controller.actualizar,
  );

  return router;
}
