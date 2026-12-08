import type {
  DashboardRepository,
  HospitalConEstado,
} from './dashboard.repository.js';

export type ActividadTipo = 'usuario' | 'hospital' | 'paciente';

export type ActividadReciente = {
  tipo: ActividadTipo;
  descripcion: string;
  fecha: string;
};

export type DashboardResumen = {
  indicadores: {
    hospitalesActivos: number;
    usuariosActivos: number;
    pacientesActivos: number;
  };
  actividadReciente: ActividadReciente[];
  hospitales: HospitalConEstado[];
};

export interface DashboardService {
  getResumen(): Promise<DashboardResumen>;
}

const DESCRIPCIONES: Record<ActividadTipo, string> = {
  usuario: 'Usuario creado',
  hospital: 'Hospital registrado',
  paciente: 'Paciente registrado',
};

export function createDashboardService({
  repository,
  actividadLimite = 5,
}: {
  repository: DashboardRepository;
  actividadLimite?: number;
}): DashboardService {
  return {
    async getResumen() {
      const [
        hospitalesActivos,
        usuariosActivos,
        pacientesActivos,
        hospitales,
        recientesUsuarios,
        recientesHospitales,
        recientesPacientes,
      ] = await Promise.all([
        repository.contarHospitalesActivos(),
        repository.contarUsuariosActivos(),
        repository.contarPacientesActivos(),
        repository.listarHospitalesConEstado(),
        repository.listarRecientesUsuarios(actividadLimite),
        repository.listarRecientesHospitales(actividadLimite),
        repository.listarRecientesPacientes(actividadLimite),
      ]);

      const eventos: ActividadReciente[] = [
        ...recientesUsuarios.map((e) => ({
          tipo: 'usuario' as const,
          descripcion: DESCRIPCIONES.usuario,
          fecha: e.fecha.toISOString(),
        })),
        ...recientesHospitales.map((e) => ({
          tipo: 'hospital' as const,
          descripcion: DESCRIPCIONES.hospital,
          fecha: e.fecha.toISOString(),
        })),
        ...recientesPacientes.map((e) => ({
          tipo: 'paciente' as const,
          descripcion: DESCRIPCIONES.paciente,
          fecha: e.fecha.toISOString(),
        })),
      ]
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .slice(0, actividadLimite);

      return {
        indicadores: { hospitalesActivos, usuariosActivos, pacientesActivos },
        actividadReciente: eventos,
        hospitales,
      };
    },
  };
}
