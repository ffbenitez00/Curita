export type ActividadTipo = 'usuario' | 'hospital' | 'paciente';

export type DashboardIndicadores = {
  hospitalesActivos: number;
  usuariosActivos: number;
  pacientesActivos: number;
};

export type ActividadReciente = {
  tipo: ActividadTipo;
  descripcion: string;
  fecha: string;
};

export type DashboardHospital = {
  id: string;
  nombre: string;
  activo: boolean;
};

export type DashboardResumen = {
  indicadores: DashboardIndicadores;
  actividadReciente: ActividadReciente[];
  hospitales: DashboardHospital[];
};
