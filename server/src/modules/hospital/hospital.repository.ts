import { and, inArray, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { hospital } from '../../db/schema/index.js';

export type HospitalBasico = {
  id: string;
  nombre: string;
};

export interface HospitalRepository {
  listarPorIds(ids: string[]): Promise<HospitalBasico[]>;
  listarActivos(): Promise<HospitalBasico[]>;
}

export function createHospitalRepository(
  executor: Executor,
): HospitalRepository {
  return {
    async listarPorIds(ids) {
      if (ids.length === 0) {
        return [];
      }
      return executor
        .select({ id: hospital.id, nombre: hospital.nombre })
        .from(hospital)
        .where(and(inArray(hospital.id, ids), isNull(hospital.fechaBaja)));
    },

    async listarActivos() {
      return executor
        .select({ id: hospital.id, nombre: hospital.nombre })
        .from(hospital)
        .where(isNull(hospital.fechaBaja))
        .orderBy(hospital.nombre);
    },
  };
}
