import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

import { AppError } from '../lib/http-error.js';

export function validateBody(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Hay datos inválidos en el formulario.',
          details,
        ),
      );
      return;
    }

    res.locals.body = result.data;
    next();
  };
}
