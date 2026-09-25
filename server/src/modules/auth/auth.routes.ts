import { Router } from 'express';

import { validateBody } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import { availabilitySchema, signUpSchema } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(service: AuthService): Router {
  const controller = createAuthController(service);
  const router = Router();

  router.post('/sign-up', validateBody(signUpSchema), controller.signUp);
  router.post(
    '/availability',
    validateBody(availabilitySchema),
    controller.availability,
  );

  return router;
}
