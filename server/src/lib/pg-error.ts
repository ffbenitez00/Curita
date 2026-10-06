/** Subconjunto de `DatabaseError` de node-postgres que se usa para mapear. */
export type PgError = {
  code?: string;
  constraint?: string;
};

const MAX_CAUSE_DEPTH = 5;

/**
 * Busca un error de Postgres con el `code` dado recorriendo la cadena de
 * `cause`. Drizzle y node-postgres envuelven el error original, asi que el
 * codigo no siempre esta en el primer nivel.
 */
export function findPgError(error: unknown, code: string): PgError | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_CAUSE_DEPTH; depth += 1) {
    if (current === null || typeof current !== 'object') {
      return undefined;
    }
    const candidate = current as PgError;
    if (candidate.code === code) {
      return candidate;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

/** `true` si el error es una violacion de unicidad del indice indicado. */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  return findPgError(error, '23505')?.constraint === constraint;
}

/** `true` si el error es una violacion de la FK indicada. */
export function isForeignKeyViolation(
  error: unknown,
  constraint: string,
): boolean {
  return findPgError(error, '23503')?.constraint === constraint;
}

/** `true` si el error es una violacion del `check` indicado. */
export function isCheckViolation(error: unknown, constraint: string): boolean {
  return findPgError(error, '23514')?.constraint === constraint;
}
