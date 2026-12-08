import { count, desc, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { hospital, paciente, usuario } from '../../db/schema/index.js';

export type HospitalConEstado = {
  id: string;
  nombre: string;
  activo: boolean;
};

export type EventoFecha = { fecha: Date };

export interface DashboardRepository {
  contarHospitalesActivos(): Promise<number>;
  contarUsuariosActivos(): Promise<number>;
  contarPacientesActivos(): Promise<number>;
  listarHospitalesConEstado(): Promise<HospitalConEstado[]>;
  listarRecientesUsuarios(limite: number): Promise<EventoFecha[]>;
  listarRecientesHospitales(limite: number): Promise<EventoFecha[]>;
  listarRecientesPacientes(limite: number): Promise<EventoFecha[]>;
}

async function contar(
  executor: Executor,
  tabla: typeof hospital | typeof usuario | typeof paciente,
): Promise<number> {
  const [row] = await executor
    .select({ total: count() })
    .from(tabla)
    .where(isNull(tabla.fechaBaja));
  return row?.total ?? 0;
}

export function createDashboardRepository(
  executor: Executor,
): DashboardRepository {
  return {
    contarHospitalesActivos: () => contar(executor, hospital),
    contarUsuariosActivos: () => contar(executor, usuario),
    contarPacientesActivos: () => contar(executor, paciente),

    async listarHospitalesConEstado() {
      const rows = await executor
        .select({
          id: hospital.id,
          nombre: hospital.nombre,
          fechaBaja: hospital.fechaBaja,
        })
        .from(hospital)
        .orderBy(hospital.nombre);
      return rows.map((row) => ({
        id: row.id,
        nombre: row.nombre,
        activo: row.fechaBaja === null,
      }));
    },

    listarRecientesUsuarios(limite) {
      return executor
        .select({ fecha: usuario.fechaAlta })
        .from(usuario)
        .orderBy(desc(usuario.fechaAlta))
        .limit(limite);
    },

    listarRecientesHospitales(limite) {
      return executor
        .select({ fecha: hospital.fechaAlta })
        .from(hospital)
        .orderBy(desc(hospital.fechaAlta))
        .limit(limite);
    },

    listarRecientesPacientes(limite) {
      return executor
        .select({ fecha: paciente.fechaAlta })
        .from(paciente)
        .orderBy(desc(paciente.fechaAlta))
        .limit(limite);
    },
  };
}
