import type { Request, Response } from 'express';

import type {
  ActualizarPerfilInput,
  AvailabilityInput,
  CambiarPasswordInput,
  SignInInput,
  SignUpInput,
} from './auth.schemas.js';
import type { AuthService, AvailabilityResponse } from './auth.service.js';

function usuarioIdDe(res: Response): string {
  return (res.locals.auth as { usuarioId: string }).usuarioId;
}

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

    async signIn(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as SignInInput;
      const result = await service.signIn(input);
      res.json(result);
    },

    async me(_req: Request, res: Response): Promise<void> {
      const session = await service.getSession(usuarioIdDe(res));
      res.json(session);
    },

    async cambiarPassword(_req: Request, res: Response): Promise<void> {
      await service.cambiarPassword(
        usuarioIdDe(res),
        res.locals.body as CambiarPasswordInput,
      );
      // 204: el cliente invalida ['auth','me'] y lee de ahi el
      // `must_change_password` ya actualizado.
      res.status(204).send();
    },

    async actualizarPerfil(_req: Request, res: Response): Promise<void> {
      await service.actualizarPerfil(
        usuarioIdDe(res),
        res.locals.body as ActualizarPerfilInput,
      );
      res.status(204).send();
    },
  };
}
