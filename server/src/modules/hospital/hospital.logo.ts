import { randomBytes } from 'node:crypto';
import path from 'node:path';

import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

import { env } from '../../env.js';

/** Nombre fijo dentro de la carpeta opaca de cada hospital. */
export const NOMBRE_ARCHIVO_LOGO = 'hospital-logo.png';

/** Token opaco de 16 bytes (32 hexadecimales). No deriva del id del hospital. */
export function generarLogoToken(): string {
  return randomBytes(16).toString('hex');
}

/**
 * Carpeta física del logo. El token se valida como un único segmento para que
 * un valor manipulado no pueda escapar de `UPLOADS_DIR`.
 */
export function carpetaLogo(token: string): string {
  const raiz = path.resolve(env.uploadsDir);
  const carpeta = path.resolve(raiz, token);
  if (
    !token ||
    token !== path.basename(token) ||
    token === '.' ||
    token === '..' ||
    !carpeta.startsWith(`${raiz}${path.sep}`)
  ) {
    throw new Error('Token de logo inválido.');
  }
  return carpeta;
}

export function rutaLogo(token: string): string {
  return path.join(carpetaLogo(token), NOMBRE_ARCHIVO_LOGO);
}

/** URL relativa que consume el client; `null` si el hospital no tiene logo. */
export function urlLogo(token: string | null): string | null {
  return token ? `/logos/${token}/${NOMBRE_ARCHIVO_LOGO}` : null;
}

/** Misma URL, resuelta en SQL para joins que ya traen la columna del hospital. */
export function logoUrlSql(token: SQLWrapper): SQL<string | null> {
  return sql<
    string | null
  >`case when ${token} is null then null else '/logos/' || ${token} || '/hospital-logo.png' end`;
}
