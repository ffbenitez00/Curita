import { eq } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { rol } from '../../db/schema/index.js';

export interface RolRepository {
  buscarPorNombre(nombre: string): Promise<{ id: string } | undefined>;
}

export function createRolRepository(executor: Executor): RolRepository {
  return {
    async buscarPorNombre(nombre) {
      const [row] = await executor
        .select({ id: rol.id })
        .from(rol)
        .where(eq(rol.nombre, nombre))
        .limit(1);
      return row;
    },
  };
}
