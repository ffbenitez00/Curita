import type { Request, RequestHandler } from 'express';
import type { ZodType } from 'zod';

import { AppError } from '../lib/http-error.js';

type Campo = (path: string) => string;

type ResultadoValidacion =
  | { success: true; data: unknown }
  | { success: false; issues: { field: string; message: string }[] };

// El body mantiene el nombre del campo pelado (contrato previo de la API);
// query y params se prefijan con la fuente para que el cliente sepa de donde
// sale el dato invalido.
const campoBody: Campo = (path) => path || 'body';
const campoQuery: Campo = (path) => (path ? `query.${path}` : 'query');
const campoParams: Campo = (path) => (path ? `params.${path}` : 'params');

function validar(
  schema: ZodType,
  valor: unknown,
  campo: Campo,
): ResultadoValidacion {
  const result = schema.safeParse(valor);

  if (result.success) {
    return { success: true, data: result.data };
  }

  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      field: campo(issue.path.join('.')),
      message: issue.message,
    })),
  };
}

function reject(issues: { field: string; message: string }[]): AppError {
  return new AppError(
    400,
    'VALIDATION_ERROR',
    'Hay datos inválidos en el formulario.',
    issues,
  );
}

// En Express 5 req.query y req.params son getters: se leen de ahi y el
// resultado validado se escribe en res.locals.<fuente>.
function aplicar(
  schema: ZodType,
  fuente: 'body' | 'query' | 'params',
  campo: Campo,
  leer: (req: Request) => unknown,
): RequestHandler {
  return (req, res, next) => {
    const result = validar(schema, leer(req), campo);

    if (!result.success) {
      next(reject(result.issues));
      return;
    }

    res.locals[fuente] = result.data;
    next();
  };
}

export function validateBody(schema: ZodType): RequestHandler {
  return aplicar(schema, 'body', campoBody, (req) => req.body);
}

export function validateQuery(schema: ZodType): RequestHandler {
  return aplicar(schema, 'query', campoQuery, (req) => req.query);
}

export function validateParams(schema: ZodType): RequestHandler {
  return aplicar(schema, 'params', campoParams, (req) => req.params);
}
