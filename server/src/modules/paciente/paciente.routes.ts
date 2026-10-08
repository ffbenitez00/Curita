import { Router } from 'express';
import type { RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createPacienteController } from './paciente.controller.js';
import {
  crearPacienteBodySchema,
  listarPacientesQuerySchema,
  pacienteIdParamsSchema,
} from './paciente.schemas.js';
import type { PacienteService } from './paciente.service.js';

export function createPacienteRouter(
  service: PacienteService,
  authenticate: RequestHandler,
  requirePermiso: RequirePermiso,
): Router {
  const controller = createPacienteController(service);

  const router = Router();

  // Listado global de pacientes: la ficha es un registro medico y no esta
  // atada a un hospital (el catalogo no tiene `pacientes.ver_todos`).
  router.get(
    '/pacientes',
    authenticate,
    requirePermiso(['pacientes.ver']),
    validateQuery(listarPacientesQuerySchema),
    controller.listar,
  );
  router.get(
    '/pacientes/:idPersona',
    authenticate,
    requirePermiso(['pacientes.ver']),
    validateParams(pacienteIdParamsSchema),
    controller.obtener,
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

  return router;
}
