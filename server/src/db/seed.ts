import { db, pool } from '../db.js';
import { hospital } from './schema/index.js';
import { HOSPITALES_SEED } from './seed-data.js';

async function main(): Promise<void> {
  const insertados = await db
    .insert(hospital)
    .values(HOSPITALES_SEED)
    .onConflictDoNothing()
    .returning({ nombre: hospital.nombre });

  const total = await db.$count(hospital);
  console.log(
    `Seed de hospitales: ${insertados.length} insertados, ${HOSPITALES_SEED.length - insertados.length} ya existían. Total en base: ${total}.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Error al ejecutar el seed de hospitales:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
