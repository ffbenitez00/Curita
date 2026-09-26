import { Router, type RequestHandler } from 'express';

import { validateBody } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import {
  availabilitySchema,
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

  return router;
}
