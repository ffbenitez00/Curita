import type { HistorialPaciente } from '@/types/historial';

/** Historial compartido por las stories de la feature. */
export const HISTORIAL_CLINICO_MOCK: HistorialPaciente = {
  alcance: 'clinico',
  paciente: {
    idPersona: 'pa-1',
    nombre: 'Ana',
    apellido: 'Destéfano',
    numeroDocumento: 30123456,
    fechaNacimiento: '1985-07-14',
    sexo: 'Femenino',
    telefono: '+54 299 555-1234',
    email: 'ana.destefano@example.com',
    domicilio: 'Mitre 125, Neuquén',
    obraSocial: 'OSDE',
    fechaAltaPaciente: '2024-02-10T12:30:00.000Z',
  },
  turnos: [
    {
      id: 'tu-1',
      fecha: '2026-10-20',
      horaInicio: '09:00:00',
      horaFin: '09:30:00',
      estado: 'atendido',
      hospital: { id: 'ho-1', nombre: 'Hospital Central' },
      medico: {
        nombre: 'Juan',
        apellido: 'Pérez',
        numeroMatricula: 'MP 12345',
      },
      especialidadNombre: 'Clínica médica',
      consultorioNumero: 4,
      visitas: [
        {
          id: 'vi-1',
          fechaAlta: '2026-10-20T12:45:00.000Z',
          numeroEstadoTurno: 4,
          diagnostico: 'Control de hipertensión arterial.',
          observacion:
            'Se ajusta medicación y se solicita laboratorio de control.',
        },
      ],
    },
  ],
  condiciones: [
    {
      id: 'co-1',
      nombre: 'Hipertensión arterial',
      tipo: 'Crónica',
      descripcion: 'Diagnóstico confirmado por laboratorio y control.',
      estudios: [
        {
          id: 'es-1',
          descripcion: 'Perfil lipídico',
          fechaEstudio: '2026-10-17',
        },
      ],
    },
  ],
  estudios: [
    {
      id: 'es-1',
      descripcion: 'Perfil lipídico',
      fechaEstudio: '2026-10-17',
      observaciones: 'Valores dentro del rango esperado.',
      fechaAlta: '2026-10-18T14:30:00.000Z',
      estado: 'aceptado',
      cantidadAdjuntos: 2,
      hospitalNombre: 'Hospital Central',
      condiciones: [
        { id: 'co-1', nombre: 'Hipertensión arterial', tipo: 'Crónica' },
      ],
    },
  ],
  recetas: [
    {
      id: 're-1',
      fechaAlta: '2026-10-20T13:10:00.000Z',
      fechaVencimiento: '2027-01-20',
      dosis: '1 comprimido cada 12 horas',
      unidades: 30,
      unidadesRetiradas: 10,
      unidadesPendientes: 20,
      descripcion: 'Continuar tratamiento y controlar presión semanalmente.',
      estado: 'disponible',
      ultimoCambioEstado: {
        fecha: '2026-10-21T10:00:00.000Z',
        usuarioNombre: 'Bruno',
        usuarioApellido: 'Gómez',
      },
      hospital: { id: 'ho-1', nombre: 'Hospital Central' },
      medico: {
        nombre: 'Juan',
        apellido: 'Pérez',
        numeroMatricula: 'MP 12345',
      },
      farmaco: {
        id: 'fa-1',
        nombreComercial: 'Enalapril 10 mg',
        descripcion: 'Antihipertensivo.',
        presentacion: 'Comprimidos',
        cantidad: 30,
        unidad: 'comprimidos',
      },
      retiros: [
        {
          id: 'rt-1',
          cantidad: 10,
          fechaRetiro: '2026-10-21',
          fechaAlta: '2026-10-21T10:00:00.000Z',
          observacion: 'Retiro en farmacia del hospital.',
          lote: {
            id: 'lo-12345678',
            fechaVencimiento: '2028-05-31T00:00:00.000Z',
          },
        },
      ],
    },
  ],
};

/** Vista completa: agrega un turno cancelado y un estudio pendiente. */
export const HISTORIAL_COMPLETO_MOCK: HistorialPaciente = {
  ...HISTORIAL_CLINICO_MOCK,
  alcance: 'completo',
  turnos: [
    ...HISTORIAL_CLINICO_MOCK.turnos,
    {
      id: 'tu-2',
      fecha: '2026-08-02',
      horaInicio: '11:00:00',
      horaFin: '11:30:00',
      estado: 'cancelado',
      hospital: { id: 'ho-2', nombre: 'Centro de Salud Almafuerte' },
      medico: {
        nombre: 'Marta',
        apellido: 'Ríos',
        numeroMatricula: 'MP 67890',
      },
      especialidadNombre: 'Cardiología',
      consultorioNumero: null,
      visitas: [],
    },
  ],
  estudios: [
    ...HISTORIAL_CLINICO_MOCK.estudios,
    {
      id: 'es-2',
      descripcion: 'Electrocardiograma',
      fechaEstudio: null,
      observaciones: 'Pendiente de revisión.',
      fechaAlta: '2026-10-22T09:00:00.000Z',
      estado: 'pendiente',
      cantidadAdjuntos: 1,
      hospitalNombre: 'Centro de Salud Almafuerte',
      condiciones: [],
    },
  ],
};
