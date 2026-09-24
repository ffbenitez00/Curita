import type { Request, Response } from 'express';

import type { SignUpInput } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export function createAuthController(service: AuthService) {
  return {
    async signUp(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as SignUpInput;
      const result = await service.signUp(input);
      res.status(201).json(result);
    },
  };
}
