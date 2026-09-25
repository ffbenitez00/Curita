import type { Request, Response } from 'express';

import type { AvailabilityInput, SignUpInput } from './auth.schemas.js';
import type { AuthService, AvailabilityResponse } from './auth.service.js';

export function createAuthController(service: AuthService) {
  return {
    async signUp(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as SignUpInput;
      const result = await service.signUp(input);
      res.status(201).json(result);
    },

    async availability(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as AvailabilityInput;
      const result: AvailabilityResponse = {};

      if (input.numeroDocumento !== undefined) {
        const { disponible } = await service.checkDocumento(
          input.numeroDocumento,
        );
        result.numeroDocumentoDisponible = disponible;
      }

      if (input.email !== undefined) {
        const { disponible } = await service.checkEmail(input.email);
        result.emailDisponible = disponible;
      }

      res.json(result);
    },
  };
}
