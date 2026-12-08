import type { MedicoTanda } from '@/components/turnos/TandaFormModal';
import type {
  Consultorio,
  CrearTandaResponse,
  TurnoConEstado,
  TurnoListado,
  Visita,
} from '@/types/turno';

/** Fixtures compartidos por las stories de `/dashboard/turnos`. */

export const CONSULTORIOS_MOCK: Consultorio[] = [
  { id: 'co-1', numero: 1, idHospital: 'h-1' },
  { id: 'co-2', numero: 2, idHospital: 'h-1' },
  { id: 'co-3', numero: 3, idHospital: 'h-1' },
];

export const ESPECIALIDADES_TURNO_MOCK: { id: string; nombre: string }[] = [
  { id: 'es-1', nombre: 'Cardiología' },
  { id: 'es-2', nombre: 'Clínica general' },
  { id: 'es-3', nombre: 'Pediatría' },
];

export const MEDICOS_TANDA_MOCK: MedicoTanda[] = [
  {
    idPersona: 'pe-1',
    nombre: 'Laura',
    apellido: 'Ferreyra',
    especialidadIds: ['es-1', 'es-2'],
  },
  {
    idPersona: 'pe-2',
    nombre: 'Diego',
    apellido: 'Álvarez',
    especialidadIds: ['es-3'],
  },
];

export const DIAS_MOCK = ['2026-10-19', '2026-10-20', '2026-10-21'];

export const TURNOS_MOCK: TurnoListado[] = [
  {
    id: 'tu-1',
    idHospital: 'hospital-norte',
    hospitalNombre: 'Hospital Norte',
    hospitalLogoUrl:
      '/logos/11111111111111111111111111111111/hospital-logo.png',
    fecha: '2026-10-19',
    horaInicio: '09:00:00',
    horaFin: '09:30:00',
    idPersona: 'pe-1',
    idEspecialidad: 'es-1',
    idConsultorio: 'co-1',
    estado: 'disponible',
    idPaciente: null,
    medicoNombre: 'Laura',
    medicoApellido: 'Ferreyra',
    especialidadNombre: 'Cardiología',
    consultorioNumero: 1,
    pacienteNombre: null,
    pacienteApellido: null,
    pacienteNumeroDocumento: null,
    minutosTolerancia: 15,
  },
  {
    id: 'tu-2',
    idHospital: 'hospital-norte',
    hospitalNombre: 'Hospital Norte',
    hospitalLogoUrl:
      '/logos/11111111111111111111111111111111/hospital-logo.png',
    fecha: '2026-10-19',
    horaInicio: '09:30:00',
    horaFin: '10:00:00',
    idPersona: 'pe-1',
    idEspecialidad: 'es-1',
    idConsultorio: 'co-1',
    estado: 'solicitado',
    idPaciente: 'pa-1',
    medicoNombre: 'Laura',
    medicoApellido: 'Ferreyra',
    especialidadNombre: 'Cardiología',
    consultorioNumero: 1,
    pacienteNombre: 'Marta',
    pacienteApellido: 'Pérez',
    pacienteNumeroDocumento: 30111222,
    minutosTolerancia: 15,
  },
  {
    id: 'tu-3',
    idHospital: 'hospital-sur',
    hospitalNombre: 'Hospital Sur',
    hospitalLogoUrl: null,
    fecha: '2026-10-20',
    horaInicio: '11:00:00',
    horaFin: '11:30:00',
    idPersona: 'pe-2',
    idEspecialidad: 'es-3',
    idConsultorio: null,
    estado: 'en_espera',
    idPaciente: 'pa-2',
    medicoNombre: 'Diego',
    medicoApellido: 'Álvarez',
    especialidadNombre: 'Pediatría',
    consultorioNumero: null,
    pacienteNombre: 'Julián',
    pacienteApellido: 'Sosa',
    pacienteNumeroDocumento: 28999888,
    minutosTolerancia: 15,
  },
  {
    id: 'tu-4',
    idHospital: 'hospital-sur',
    hospitalNombre: 'Hospital Sur',
    hospitalLogoUrl: null,
    fecha: '2026-10-21',
    horaInicio: '08:00:00',
    horaFin: '08:30:00',
    idPersona: 'pe-2',
    idEspecialidad: 'es-3',
    idConsultorio: 'co-3',
    estado: 'atendido',
    idPaciente: 'pa-3',
    medicoNombre: 'Diego',
    medicoApellido: 'Álvarez',
    especialidadNombre: 'Pediatría',
    consultorioNumero: 3,
    pacienteNombre: 'Rocío',
    pacienteApellido: 'Díaz',
    pacienteNumeroDocumento: 33555444,
    minutosTolerancia: 15,
  },
];

export const NOMBRES_MEDICOS_MOCK: Record<string, string> = {
  'pe-1': 'Ferreyra, Laura',
  'pe-2': 'Álvarez, Diego',
};

export const NOMBRES_ESPECIALIDADES_MOCK: Record<string, string> = {
  'es-1': 'Cardiología',
  'es-2': 'Clínica general',
  'es-3': 'Pediatría',
};

export const NUMEROS_CONSULTORIOS_MOCK: Record<string, string> = {
  'co-1': '1',
  'co-2': '2',
  'co-3': '3',
};

export const RESULTADO_TANDA_MOCK: CrearTandaResponse = {
  creados: 8,
  omitidos: [
    {
      fecha: '2026-10-20',
      horaInicio: '09:00:00',
      horaFin: '09:30:00',
      motivo: 'medico',
    },
    {
      fecha: '2026-10-20',
      horaInicio: '09:30:00',
      horaFin: '10:00:00',
      motivo: 'consultorio',
    },
    {
      fecha: '2026-10-19',
      horaInicio: '08:00:00',
      horaFin: '08:30:00',
      motivo: 'pasado',
    },
  ],
};

/** Detalle del turno `tu-2` con su estado vigente (para el comprobante). */
export const COMPROBANTE_MOCK: TurnoConEstado = {
  turno: {
    id: 'tu-2',
    idHospital: 'hospital-norte',
    hospitalNombre: 'Hospital Norte',
    hospitalLogoUrl:
      '/logos/11111111111111111111111111111111/hospital-logo.png',
    idPersona: 'pe-1',
    idEspecialidad: 'es-1',
    idConsultorio: 'co-1',
    fecha: '2026-10-19',
    horaInicio: '09:30:00',
    horaFin: '10:00:00',
    medicoNombre: 'Laura',
    medicoApellido: 'Ferreyra',
    especialidadNombre: 'Cardiología',
    consultorioNumero: 1,
  },
  estado: {
    numero: 2,
    estado: 'solicitado',
    idUsuario: 'us-1',
    idPaciente: 'pa-1',
    fecha: '2026-10-15T12:00:00.000Z',
  },
};

/** Visitas del historial operativo de un paciente. */
export const VISITAS_MOCK: Visita[] = [
  {
    id: 'vi-1',
    idPaciente: 'pa-1',
    idTurno: 'tu-4',
    numeroEstadoTurno: 5,
    observacion: 'Control sin complicaciones.',
    diagnostico: 'Hipertensión controlada',
    fechaAlta: '2026-10-12T13:30:00.000Z',
    fecha: '2026-10-12',
    horaInicio: '10:00:00',
    horaFin: '10:30:00',
    medicoNombre: 'Laura',
    medicoApellido: 'Ferreyra',
    especialidadNombre: 'Cardiología',
  },
  {
    id: 'vi-2',
    idPaciente: 'pa-1',
    idTurno: 'tu-3',
    numeroEstadoTurno: 5,
    observacion: null,
    diagnostico: null,
    fechaAlta: '2026-08-01T09:15:00.000Z',
    fecha: '2026-08-01',
    horaInicio: '09:00:00',
    horaFin: '09:30:00',
    medicoNombre: 'Diego',
    medicoApellido: 'Álvarez',
    especialidadNombre: 'Pediatría',
  },
];
