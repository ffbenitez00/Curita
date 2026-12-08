import { access, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';

import { eq } from 'drizzle-orm';

import { db, pool } from '../db.js';
import { env } from '../env.js';
import {
  carpetaLogo,
  generarLogoToken,
  rutaLogo,
} from '../modules/hospital/hospital.logo.js';
import { hospital } from './schema/index.js';

/**
 * Migracion one-shot de los logos historicos `{idHospital}.png` al esquema
 * opaco `<token>/hospital-logo.png`.
 *
 * Es idempotente: solo procesa hospitales con `logo_token` nulo y un archivo
 * legacy existente. Si el archivo ya fue movido, no hace nada.
 *
 * Se ejecuta desde `server/` con `npm run db:migrar-logos`. En Docker conviene
 * correr `node dist/db/migrar-logos.js` para que vea el volumen de logos.
 */
async function existe(ruta: string): Promise<boolean> {
  try {
    await access(ruta);
    return true;
  } catch {
    return false;
  }
}

async function migrarLogos(): Promise<void> {
  const filas = await db
    .select({
      id: hospital.id,
      nombre: hospital.nombre,
      logoToken: hospital.logoToken,
    })
    .from(hospital);

  let migrados = 0;
  let sinArchivo = 0;

  for (const fila of filas) {
    if (fila.logoToken) {
      continue;
    }

    const rutaLegacy = path.join(env.uploadsDir, `${fila.id}.png`);
    if (!(await existe(rutaLegacy))) {
      sinArchivo += 1;
      continue;
    }

    const token = generarLogoToken();
    const destino = rutaLogo(token);

    await mkdir(carpetaLogo(token), { recursive: true });
    await rename(rutaLegacy, destino);

    try {
      await db
        .update(hospital)
        .set({ logoToken: token, fechaActualizacion: new Date() })
        .where(eq(hospital.id, fila.id));
    } catch (error) {
      // No dejar el archivo en una carpeta que la base no conoce.
      await rename(destino, rutaLegacy).catch(() => undefined);
      throw error;
    }

    migrados += 1;
    console.log(`logo migrado: ${fila.nombre} -> ${token}/hospital-logo.png`);
  }

  console.log(
    `logos: ${migrados} migrados, ${sinArchivo} sin archivo legacy, ${filas.length} hospitales revisados.`,
  );
}

try {
  await migrarLogos();
} finally {
  await pool.end();
}
