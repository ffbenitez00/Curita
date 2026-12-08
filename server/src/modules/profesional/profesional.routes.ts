import { Router, type RequestHandler } from 'express';

import type { RequirePermiso } from '../../middleware/authorize.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import { createProfesionalController } from './profesional.controller.js';
import {
  asignarEspecialidadBodySchema,
  crearEspecialidadBodySchema,
  crearProfesionalBodySchema,
  disponibilidadProfesionalQuerySchema,
  especialidadHospitalQuerySchema,
  especialidadParamsSchema,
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
  requirePermiso: RequirePermiso,
): Router {
  const controller = createProfesionalController(service);
  const router = Router();

  router.get(
    '/profesionales',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.ver']),
    validateQuery(listarProfesionalesQuerySchema),
    controller.listar,
  );
  router.get(
    '/profesionales/disponibilidad',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.ver']),
    validateQuery(disponibilidadProfesionalQuerySchema),
    controller.disponibilidad,
  );
  router.post(
    '/profesionales',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.gestionar']),
    validateBody(crearProfesionalBodySchema),
    controller.crear,
  );
  router.post(
    '/profesionales/medicos',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.gestionar']),
    validateBody(registrarMedicoBodySchema),
    controller.registrarMedico,
  );
  router.post(
    '/profesionales/enfermeros',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.gestionar']),
    validateBody(registrarEnfermeroBodySchema),
    controller.registrarEnfermero,
  );
  router.post(
    '/profesionales/farmaceutas',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.gestionar']),
    validateBody(registrarFarmaceutaBodySchema),
    controller.registrarFarmaceuta,
  );
  router.post(
    '/profesionales/:idPersona/especialidades',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.gestionar']),
    validateParams(profesionalIdParamsSchema),
    validateBody(asignarEspecialidadBodySchema),
    controller.asignarEspecialidad,
  );
  router.delete(
    '/profesionales/:idPersona/especialidades/:idEspecialidad',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.gestionar']),
    validateParams(especialidadParamsSchema),
    validateQuery(especialidadHospitalQuerySchema),
    controller.quitarEspecialidad,
  );
  // Listar especialidades es de lectura y lo necesita cualquiera que registre
  // un profesional, asi que no exige rol de administracion: solo el permiso de
  // ver profesionales.
  router.get(
    '/especialidades',
    authenticate,
    requirePermiso(['profesionales.ver']),
    controller.listarEspecialidades,
  );
  router.post(
    '/especialidades',
    authenticate,
    requireActor,
    requirePermiso(['profesionales.gestionar']),
    validateBody(crearEspecialidadBodySchema),
    controller.crearEspecialidad,
  );

  return router;
}
