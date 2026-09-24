import type { ErrorRequestHandler } from 'express';

import { AppError, type ErrorDetail } from '../lib/http-error.js';

type ErrorBody = {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
};

type PgError = {
  code?: string;
  constraint?: string;
};

const UNIQUE_CONSTRAINTS: Record<string, { code: string; message: string }> = {
  persona_numero_documento_unique: {
    code: 'DOCUMENT_ALREADY_REGISTERED',
    message: 'Los datos proporcionados ya se encuentran registrados.',
  },
  persona_email_lower_idx: {
    code: 'EMAIL_ALREADY_REGISTERED',
    message: 'El correo electrónico ya se encuentra registrado.',
  },
};

export function mapError(error: unknown): { status: number; body: ErrorBody } {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      },
    };
  }

  const pgError = error as PgError | null;
  const mapped =
    pgError?.code === '23505' && pgError.constraint
      ? UNIQUE_CONSTRAINTS[pgError.constraint]
      : undefined;

  if (mapped) {
    return { status: 409, body: { error: mapped } };
  }

  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'No se pudo completar el registro.',
      },
    },
  };
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  void _next;
  const { status, body } = mapError(error);
  res.status(status).json(body);
};
