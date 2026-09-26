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

const MAX_CAUSE_DEPTH = 5;

function findUniqueViolation(error: unknown): PgError | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_CAUSE_DEPTH; depth += 1) {
    if (current === null || typeof current !== 'object') {
      return undefined;
    }
    const candidate = current as PgError;
    if (candidate.code === '23505' && candidate.constraint) {
      return candidate;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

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

  const pgError = findUniqueViolation(error);
  const mapped =
    pgError && pgError.constraint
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
        message: 'No se pudo completar la operación.',
      },
    },
  };
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  void _next;
  const { status, body } = mapError(error);
  res.status(status).json(body);
};
