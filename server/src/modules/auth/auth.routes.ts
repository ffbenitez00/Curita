import { Router, type RequestHandler } from 'express';

import { validateBody } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import {
  actualizarPerfilSchema,
  availabilitySchema,
  cambiarPasswordSchema,
  signInSchema,
  signUpSchema,
} from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(
  service: AuthService,
  authenticate: RequestHandler,
): Router {
  const controller = createAuthController(service);
  const router = Router();

  router.post('/sign-up', validateBody(signUpSchema), controller.signUp);
  router.post(
    '/availability',
    validateBody(availabilitySchema),
    controller.availability,
  );
  router.post('/sign-in', validateBody(signInSchema), controller.signIn);
  router.get('/me', authenticate, controller.me);

  // Los dos formularios de `/cuenta`. Ambos exigen la clave actual y validan
  // en el service, no solo en el schema.
  router.patch(
    '/password',
    authenticate,
    validateBody(cambiarPasswordSchema),
    controller.cambiarPassword,
  );
  router.patch(
    '/perfil',
    authenticate,
    validateBody(actualizarPerfilSchema),
    controller.actualizarPerfil,
  );

  return router;
}
