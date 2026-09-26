import type { RequestHandler } from 'express';

import { AppError } from '../lib/http-error.js';
import type { TokenService } from '../lib/jwt.js';
import type { UsuarioRepository } from '../modules/usuario/usuario.repository.js';

export type AuthenticateDependencies = {
  tokenService: TokenService;
  usuarioRepository: Pick<UsuarioRepository, 'buscarActivoPorId'>;
};

function unauthorized(): AppError {
  return new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.');
}

export function createAuthenticate({
  tokenService,
  usuarioRepository,
}: AuthenticateDependencies): RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      next(unauthorized());
      return;
    }

    let sub: string;
    try {
      ({ sub } = await tokenService.verify(
        header.slice('Bearer '.length).trim(),
      ));
    } catch {
      next(unauthorized());
      return;
    }

    const usuarioActivo = await usuarioRepository.buscarActivoPorId(sub);
    if (!usuarioActivo) {
      next(unauthorized());
      return;
    }

    res.locals.auth = { usuarioId: usuarioActivo.id };
    next();
  };
}
