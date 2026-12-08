import type {
  CondicionPaciente,
  EstudioDetalle,
  EstudioListado,
} from '@/types/estudio';

/** Fixtures compartidos por las stories de `/dashboard/estudios`. */

export const ESTUDIOS_MOCK: EstudioListado[] = [
  {
    id: 'es-1',
    idPaciente: 'pa-1',
    idHospital: 'h-1',
    descripcion: 'Hemograma completo',
    fechaEstudio: '2026-10-17',
    observaciones: 'Realizado en el laboratorio del Hospital Norte.',
    adjuntoUrl: 'https://example.com/estudios/hemograma.pdf',
    fechaAlta: '2026-10-18T14:30:00.000Z',
    pacienteNombre: 'Ana',
    pacienteApellido: 'Destéfano',
    pacienteNumeroDocumento: 30123456,
    estado: 'pendiente',
    numeroEstado: 1,
    cantidadAdjuntos: 2,
  },
  {
    id: 'es-2',
    idPaciente: 'pa-2',
    idHospital: 'h-1',
    descripcion: 'Radiografía de tórax',
    fechaEstudio: '2026-10-16',
    observaciones: null,
    adjuntoUrl: 'https://example.com/estudios/torax.png',
    fechaAlta: '2026-10-17T09:15:00.000Z',
    pacienteNombre: 'Bruno',
    pacienteApellido: 'Gómez',
    pacienteNumeroDocumento: 28999111,
    estado: 'en_revision',
    numeroEstado: 2,
    cantidadAdjuntos: 1,
  },
  {
    id: 'es-3',
    idPaciente: 'pa-3',
    idHospital: null,
    descripcion: 'Perfil lipídico',
    fechaEstudio: '2026-10-14',
    observaciones: null,
    adjuntoUrl: null,
    fechaAlta: '2026-10-16T18:40:00.000Z',
    pacienteNombre: 'Carla',
    pacienteApellido: 'Ríos',
    pacienteNumeroDocumento: 33444555,
    estado: 'aceptado',
    numeroEstado: 3,
    cantidadAdjuntos: 3,
  },
  {
    id: 'es-4',
    idPaciente: 'pa-4',
    idHospital: 'h-1',
    descripcion: 'Electrocardiograma',
    fechaEstudio: null,
    observaciones: 'No se pudo leer el trazado.',
    adjuntoUrl: 'https://example.com/estudios/ecg.pdf',
    fechaAlta: '2026-10-15T11:05:00.000Z',
    pacienteNombre: 'Diego',
    pacienteApellido: 'Paz',
    pacienteNumeroDocumento: 27666555,
    estado: 'rechazado',
    numeroEstado: 3,
    cantidadAdjuntos: 1,
  },
];

export const ESTUDIO_DETALLE_MOCK: EstudioDetalle = {
  ...ESTUDIOS_MOCK[1],
  condiciones: [
    { id: 'co-1', nombre: 'Asma', tipo: 'Respiratoria' },
    { id: 'co-2', nombre: 'Hipertensión arterial', tipo: 'Crónica' },
  ],
  adjuntos: [
    {
      id: 'ad-1',
      nombreOriginal: 'radiografia-torax.png',
      mime: 'image/png',
      tamano: 2_400_000,
      fechaAlta: '2026-10-17T09:15:00.000Z',
    },
  ],
  historial: [
    {
      numero: 1,
      estado: 'pendiente',
      idUsuario: 'us-1',
      usuarioNombre: 'Ana',
      usuarioApellido: 'Pérez',
      observacion: null,
      fecha: '2026-10-17T09:15:00.000Z',
    },
    {
      numero: 2,
      estado: 'en_revision',
      idUsuario: 'us-2',
      usuarioNombre: 'Bruno',
      usuarioApellido: 'Gómez',
      observacion: null,
      fecha: '2026-10-18T10:00:00.000Z',
    },
  ],
};

export const CONDICIONES_MOCK: CondicionPaciente[] = [
  {
    id: 'co-1',
    nombre: 'Hipertensión arterial',
    tipo: 'Crónica',
    descripcion: null,
  },
  {
    id: 'co-2',
    nombre: 'Diabetes tipo 2',
    tipo: 'Crónica',
    descripcion: null,
  },
];
