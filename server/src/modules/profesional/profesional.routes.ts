import { Router, type RequestHandler } from 'express';

import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createProfesionalController } from './profesional.controller.js';
import {
  asignarEspecialidadBodySchema,
  crearEspecialidadBodySchema,
  listarProfesionalesQuerySchema,
  profesionalIdParamsSchema,
  registrarEnfermeroBodySchema,
  registrarFarmaceutaBodySchema,
  registrarMedicoBodySchema,
} from './profesional.schemas.js';
import type { ProfesionalService } from './profesional.service.js';

export function createProfesionalRouter(
  service: ProfesionalService,
  authenticate: RequestHandler,
  requireActor: RequestHandler,
): Router {
  const controller = createProfesionalController(service);
  const router = Router();

  router.get(
    '/profesionales',
    authenticate,
    requireActor,
    validateQuery(listarProfesionalesQuerySchema),
    controller.listar,
  );
  router.post(
    '/profesionales/medicos',
    authenticate,
    requireActor,
    validateBody(registrarMedicoBodySchema),
    controller.registrarMedico,
  );
  router.post(
    '/profesionales/enfermeros',
    authenticate,
    requireActor,
    validateBody(registrarEnfermeroBodySchema),
    controller.registrarEnfermero,
  );
  router.post(
    '/profesionales/farmaceutas',
    authenticate,
    requireActor,
    validateBody(registrarFarmaceutaBodySchema),
    controller.registrarFarmaceuta,
  );
  router.post(
    '/profesionales/:idPersona/especialidades',
    authenticate,
    requireActor,
    validateParams(profesionalIdParamsSchema),
    validateBody(asignarEspecialidadBodySchema),
    controller.asignarEspecialidad,
  );
  // Listar especialidades es de lectura y lo necesita cualquiera que registre
  // un profesional, asi que no exige rol de administracion.
  router.get('/especialidades', authenticate, controller.listarEspecialidades);
  router.post(
    '/especialidades',
    authenticate,
    requireActor,
    validateBody(crearEspecialidadBodySchema),
    controller.crearEspecialidad,
  );

  return router;
}
