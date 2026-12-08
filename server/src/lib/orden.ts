import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

/** Dirección de ordenamiento aceptada por la API. */
export type DireccionOrden = 'asc' | 'desc';

/**
 * Normaliza la dirección: cualquier valor ausente cae en `asc`. Los schemas de
 * cada módulo ya validan el enum, así que este helper es defensivo.
 */
export function direccionOrden(direccion?: DireccionOrden): DireccionOrden {
  return direccion === 'desc' ? 'desc' : 'asc';
}

/**
 * Expresión de orden con `NULLS LAST` explícito. El orden por defecto de
 * Postgres deja los nulos al final en `asc` pero al principio en `desc`; la
 * API promete el mismo criterio en ambas direcciones.
 */
export function ordenar(
  expresion: SQLWrapper,
  direccion?: DireccionOrden,
): SQL {
  return sql`${expresion} ${sql.raw(direccionOrden(direccion))} NULLS LAST`;
}

/**
 * Expresión de orden para texto: ignora mayúsculas y tildes de las vocales
 * (á, é, í, ó, ú, ü). La ñ/Ñ se conserva como letra distinta; solo se unifica
 * su caso. Se usa `translate` en lugar de la extensión `unaccent` para no
 * requerir cambios de base.
 */
export function ordenarTexto(
  expresion: SQLWrapper,
  direccion?: DireccionOrden,
): SQL {
  return ordenar(
    sql`lower(translate(${expresion}, 'áéíóúüÁÉÍÓÚÜÑ', 'aeiouuAEIOUUñ'))`,
    direccion,
  );
}

/** Desempate estable por la clave primaria de la fila. */
export function ordenarPorId(
  id: SQLWrapper,
  direccion: DireccionOrden = 'asc',
): SQL {
  return ordenar(id, direccion);
}

type ValorOrden = string | number | boolean | Date | null | undefined;

/**
 * Normaliza un valor para compararlo en memoria: vacío y nulo son "sin valor"
 * (van al final), las fechas se comparan por timestamp.
 */
function normalizar(valor: ValorOrden): string | number | boolean | null {
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  if (valor instanceof Date) {
    return valor.getTime();
  }
  return valor;
}

function compararNoNulos(
  a: string | number | boolean,
  b: string | number | boolean,
): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b);
  }
  // `sensitivity: 'base'` ignora tildes y mayúsculas; la ñ conserva su orden.
  return String(a).localeCompare(String(b), 'es', {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * Ordena una copia de `items` por el valor devuelto por `valor`, con nulos al
 * final en ambas direcciones y desempate estable por `id`.
 */
export function ordenarEnMemoria<T>(
  items: readonly T[],
  valor: (item: T) => ValorOrden,
  direccion: DireccionOrden | undefined,
  id: (item: T) => string,
): T[] {
  const descendente = direccionOrden(direccion) === 'desc';

  return [...items].sort((a, b) => {
    const va = normalizar(valor(a));
    const vb = normalizar(valor(b));

    if (va === null || vb === null) {
      if (va === null && vb === null) {
        return id(a).localeCompare(id(b));
      }
      // Los nulos van al final sin importar la dirección.
      return va === null ? 1 : -1;
    }

    const comparacion = compararNoNulos(va, vb);
    if (comparacion !== 0) {
      return descendente ? -comparacion : comparacion;
    }
    return id(a).localeCompare(id(b));
  });
}
