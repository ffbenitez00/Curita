import type { EstadoEstudio } from '@/types/estudio';
import type { EstadoReceta } from '@/types/receta';
import type { EstadoTurno } from '@/types/turno';

export type AlcanceHistorial = 'clinico' | 'completo';

export type DatosPersonalesHistorial = {
  idPersona: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
  obraSocial: string | null;
  /** ISO timestamp del alta de la ficha de paciente. */
  fechaAltaPaciente: string;
};

export type HospitalHistorial = {
  id: string;
  nombre: string;
};

export type MedicoHistorial = {
  nombre: string;
  apellido: string;
  numeroMatricula: string | null;
};

export type VisitaHistorial = {
  id: string;
  /** ISO timestamp del alta de la visita. */
  fechaAlta: string;
  numeroEstadoTurno: number;
  diagnostico: string | null;
  observacion: string | null;
};

export type TurnoHistorial = {
  id: string;
  /** AAAA-MM-DD. */
  fecha: string;
  /** HH:MM:SS. */
  horaInicio: string;
  /** HH:MM:SS. */
  horaFin: string;
  estado: EstadoTurno | null;
  hospital: HospitalHistorial;
  medico: MedicoHistorial;
  especialidadNombre: string;
  consultorioNumero: number | null;
  visitas: VisitaHistorial[];
};

export type CondicionHistorial = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
  /** Solo estudios con estado vigente `aceptado`. */
  estudios: Array<{
    id: string;
    descripcion: string;
    fechaEstudio: string | null;
  }>;
};

export type EstudioHistorial = {
  id: string;
  descripcion: string;
  fechaEstudio: string | null;
  observaciones: string | null;
  fechaAlta: string;
  estado: EstadoEstudio | null;
  cantidadAdjuntos: number;
  hospitalNombre: string | null;
  condiciones: Array<{
    id: string;
    nombre: string;
    tipo: string | null;
  }>;
};

export type RetiroHistorial = {
  id: string;
  cantidad: number;
  /** AAAA-MM-DD. */
  fechaRetiro: string;
  fechaAlta: string;
  observacion: string | null;
  lote: {
    id: string;
    /** ISO timestamp del vencimiento del lote. */
    fechaVencimiento: string | null;
  } | null;
};

export type RecetaHistorial = {
  id: string;
  fechaAlta: string;
  fechaVencimiento: string | null;
  dosis: string | null;
  unidades: number | null;
  unidadesRetiradas: number;
  unidadesPendientes: number | null;
  descripcion: string | null;
  estado: EstadoReceta | null;
  ultimoCambioEstado: {
    fecha: string;
    usuarioNombre: string | null;
    usuarioApellido: string | null;
  } | null;
  hospital: HospitalHistorial;
  medico: MedicoHistorial;
  farmaco: {
    id: string;
    nombreComercial: string;
    descripcion: string | null;
    presentacion: string | null;
    cantidad: number | null;
    unidad: string | null;
  };
  retiros: RetiroHistorial[];
};

export type HistorialPaciente = {
  alcance: AlcanceHistorial;
  paciente: DatosPersonalesHistorial;
  turnos: TurnoHistorial[];
  condiciones: CondicionHistorial[];
  estudios: EstudioHistorial[];
  recetas: RecetaHistorial[];
};
