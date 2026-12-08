/**
 * Actividad clínica de demostración: turnos, visitas, recetas y estudios.
 *
 * Los datos se declaran acá y `seed-actividad.ts` los inserta resolviendo ids
 * contra la base. Las fechas son fijas para que la demo de diciembre de 2026
 * siempre muestre las mismas semanas.
 *
 * Los turnos futuros se generan a partir de una grilla: el Castro concentra
 * medicina general en las semanas del 7 al 11 y del 14 al 18 de diciembre.
 */

import { HOSPITALES_SEED } from '../seed-data.js';

export type EstadoRecetaActividad = 'disponible' | 'consumida' | 'vencida';

export type RecetaActividadSeed = {
  /** Nombre comercial exacto de `farmaco.nombre_comercial`. */
  farmaco: string;
  unidades: number;
  dosis: string;
  descripcion: string;
  estado: EstadoRecetaActividad;
  /** Fecha ISO (`YYYY-MM-DD`) o `null`. */
  fechaVencimiento: string | null;
};

export type EstadoEstudioActividad = 'pendiente' | 'aceptado';

export type EstudioActividadSeed = {
  descripcion: string;
  /** Fecha ISO (`YYYY-MM-DD`). */
  fechaEstudio: string;
  observaciones: string;
  /** Nombres de `condicion.nombre`. */
  condiciones: string[];
  estado?: EstadoEstudioActividad;
};

export type VisitaActividadSeed = {
  /** Fecha ISO del turno atendido. */
  fecha: string;
  horaInicio: string;
  horaFin: string;
  /** Email del médico que atendió. */
  medicoEmail: string;
  /** Nombre de `especialidad.nombre`; debe coincidir con la del médico. */
  especialidad: string;
  /** Número de consultorio del hospital. */
  consultorioNumero: number;
  diagnostico: string;
  observacion: string;
  recetas: RecetaActividadSeed[];
  estudios: EstudioActividadSeed[];
};

export type PacienteActividadSeed = {
  /** DNI del paciente en `PACIENTES_SEED`. */
  pacienteDocumento: number;
  /** Nombre exacto del hospital en `hospital.nombre`. */
  hospital: string;
  visitas: VisitaActividadSeed[];
};

const H0 = HOSPITALES_SEED[0].nombre;
const H1 = HOSPITALES_SEED[1].nombre;
const H2 = HOSPITALES_SEED[2].nombre;
const H3 = HOSPITALES_SEED[3].nombre;
const H4 = HOSPITALES_SEED[4].nombre;

export const ACTIVIDAD_PACIENTES_SEED: PacienteActividadSeed[] = [
  // Castro: los primeros tres pacientes tienen dos visitas para que el
  // historial clínico muestre evolución, no una sola foto.
  {
    pacienteDocumento: 28000001,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-09-14',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Hipertensión arterial',
        observacion:
          'Control de presión arterial. Se ajusta el tratamiento y se solicita laboratorio.',
        recetas: [
          {
            farmaco: 'Losartan 50 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
          {
            farmaco: 'Metformina 850 mg',
            unidades: 60,
            dosis: '1 comprimido cada 12 h',
            descripcion: 'Diabetes mellitus tipo 2',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Electrocardiograma',
            fechaEstudio: '2026-09-14',
            observaciones: 'Ritmo sinusal. Sin signos de hipertrofia.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-09-13',
            observaciones: 'Glucemia y perfil lipídico dentro de parámetros.',
            condiciones: ['Diabetes mellitus tipo 2'],
            estado: 'aceptado',
          },
        ],
      },
      {
        fecha: '2026-10-19',
        horaInicio: '09:30',
        horaFin: '10:00',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Control de diabetes mellitus tipo 2',
        observacion:
          'Glucemia en rango. Continúa con metformina y control trimestral.',
        recetas: [
          {
            farmaco: 'Metformina 850 mg',
            unidades: 30,
            dosis: '1 comprimido cada 12 h',
            descripcion: 'Diabetes mellitus tipo 2',
            estado: 'consumida',
            fechaVencimiento: '2026-12-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Hemoglobina glicosilada',
            fechaEstudio: '2026-10-18',
            observaciones: 'HbA1c 6,8 %. Buen control metabólico.',
            condiciones: ['Diabetes mellitus tipo 2'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 34000002,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-08-24',
        horaInicio: '10:00',
        horaFin: '10:30',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Asma bronquial',
        observacion:
          'Buen control con inhalador a demanda. Se refuerza técnica.',
        recetas: [
          {
            farmaco: 'Salbutamol 100 mcg',
            unidades: 1,
            dosis: '2 inhalaciones cada 6 h si hay crisis',
            descripcion: 'Asma',
            estado: 'disponible',
            fechaVencimiento: '2027-08-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Espirometría',
            fechaEstudio: '2026-08-24',
            observaciones: 'Patrón obstructivo leve reversible.',
            condiciones: ['Asma'],
            estado: 'aceptado',
          },
        ],
      },
      {
        fecha: '2026-11-09',
        horaInicio: '10:00',
        horaFin: '10:30',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Control de asma',
        observacion: 'Sin crisis en el último trimestre. Continúa a demanda.',
        recetas: [],
        estudios: [],
      },
    ],
  },
  {
    pacienteDocumento: 31000003,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-07-15',
        horaInicio: '11:00',
        horaFin: '11:30',
        medicoEmail: 'medico2_castro@curita.com',
        especialidad: 'Cardiologia',
        consultorioNumero: 2,
        diagnostico: 'Hipertensión arterial',
        observacion:
          'Se inicia enalapril. Antecedente de úlcera péptica, se agrega omeprazol.',
        recetas: [
          {
            farmaco: 'Enalapril 10 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-07-31',
          },
          {
            farmaco: 'Omeprazol 20 mg',
            unidades: 30,
            dosis: '1 cápsula en ayunas',
            descripcion: 'Protección gástrica',
            estado: 'disponible',
            fechaVencimiento: '2027-07-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Electrocardiograma',
            fechaEstudio: '2026-07-15',
            observaciones: 'Ritmo sinusal. Frecuencia 72 lpm.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
          {
            descripcion: 'Endoscopía digestiva alta',
            fechaEstudio: '2026-07-10',
            observaciones: 'Úlcera gástrica en resolución.',
            condiciones: ['Ulcera peptica'],
            estado: 'aceptado',
          },
        ],
      },
      {
        fecha: '2026-10-28',
        horaInicio: '11:00',
        horaFin: '11:30',
        medicoEmail: 'medico2_castro@curita.com',
        especialidad: 'Cardiologia',
        consultorioNumero: 2,
        diagnostico: 'Control cardiológico',
        observacion:
          'Presión arterial controlada. Sin cambios en el tratamiento.',
        recetas: [],
        estudios: [],
      },
    ],
  },
  {
    pacienteDocumento: 22500004,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-09-02',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Alergia a penicilina',
        observacion:
          'Se indica tratamiento sintomático. Evitar betalactámicos y registrar la alergia.',
        recetas: [
          {
            farmaco: 'Dipirona 500 mg',
            unidades: 20,
            dosis: '1 comprimido cada 8 h',
            descripcion: 'Dolor',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-09-01',
            observaciones: 'Sin alteraciones significativas.',
            condiciones: ['Alergia a penicilina'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 24500009,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-09-29',
        horaInicio: '09:30',
        horaFin: '10:00',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Hipertensión arterial',
        observacion: 'Control de presión. Se mantiene losartán.',
        recetas: [
          {
            farmaco: 'Losartan 50 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Electrocardiograma',
            fechaEstudio: '2026-09-29',
            observaciones: 'Ritmo sinusal. Sin alteraciones agudas.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 28400014,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-11-03',
        horaInicio: '11:00',
        horaFin: '11:30',
        medicoEmail: 'medico2_castro@curita.com',
        especialidad: 'Cardiologia',
        consultorioNumero: 2,
        diagnostico: 'Hipertensión arterial con insuficiencia renal',
        observacion:
          'Se ajusta amlodipino. Control de función renal en 30 días.',
        recetas: [
          {
            farmaco: 'Amlodipino 5 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-11-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Electrocardiograma',
            fechaEstudio: '2026-11-03',
            observaciones: 'Ritmo sinusal. Sin signos de sobrecarga.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
          {
            descripcion: 'Laboratorio renal',
            fechaEstudio: '2026-11-02',
            observaciones:
              'Creatinina 1,4 mg/dl. Filtrado levemente disminuido.',
            condiciones: ['Insuficiencia renal'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 23800019,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-10-15',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Hipertensión arterial',
        observacion: 'Control de presión. Se mantiene losartán.',
        recetas: [
          {
            farmaco: 'Losartan 50 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-10-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-10-14',
            observaciones: 'Perfil lipídico y renal sin alteraciones.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  // Cuenta global del portal (`paciente@curita.com`, Ana Destéfano). Dos
  // visitas en el Castro para que el historial de la demo no arranque vacío.
  {
    pacienteDocumento: 90000192,
    hospital: H0,
    visitas: [
      {
        fecha: '2026-09-21',
        horaInicio: '09:30',
        horaFin: '10:00',
        medicoEmail: 'medico1_castro@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Hipertensión arterial',
        observacion:
          'Detección de presión elevada en control. Se inicia losartán y se solicita laboratorio.',
        recetas: [
          {
            farmaco: 'Losartan 50 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-09-20',
            observaciones:
              'Perfil lipídico y función renal dentro de parámetros.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
        ],
      },
      {
        fecha: '2026-11-16',
        horaInicio: '15:00',
        horaFin: '15:30',
        medicoEmail: 'medico2_castro@curita.com',
        especialidad: 'Cardiologia',
        consultorioNumero: 2,
        diagnostico: 'Control de hipertensión arterial',
        observacion:
          'Presión arterial controlada con losartán. Electrocardiograma sin hipertrofia.',
        recetas: [],
        estudios: [
          {
            descripcion: 'Electrocardiograma',
            fechaEstudio: '2026-11-16',
            observaciones:
              'Ritmo sinusal. Sin signos de hipertrofia ventricular.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  // Bouquet Roldán
  {
    pacienteDocumento: 29000005,
    hospital: H1,
    visitas: [
      {
        fecha: '2026-08-12',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_bouquet@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Insuficiencia renal leve',
        observacion: 'Control de función renal. Se evita metformina.',
        recetas: [
          {
            farmaco: 'Amlodipino 5 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-08-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio renal',
            fechaEstudio: '2026-08-11',
            observaciones: 'Creatinina 1,3 mg/dl. Sin proteinuria.',
            condiciones: ['Insuficiencia renal'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 29800011,
    hospital: H1,
    visitas: [
      {
        fecha: '2026-08-05',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_bouquet@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Asma bronquial',
        observacion: 'Se indica salbutamol a demanda.',
        recetas: [
          {
            farmaco: 'Salbutamol 100 mcg',
            unidades: 1,
            dosis: '2 inhalaciones cada 6 h si hay crisis',
            descripcion: 'Asma',
            estado: 'disponible',
            fechaVencimiento: '2027-08-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Espirometría',
            fechaEstudio: '2026-08-05',
            observaciones: 'Obstrucción leve reversible con broncodilatador.',
            condiciones: ['Asma'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 32600016,
    hospital: H1,
    visitas: [
      {
        fecha: '2026-07-01',
        horaInicio: '10:00',
        horaFin: '10:30',
        medicoEmail: 'medico2_bouquet@curita.com',
        especialidad: 'Traumatologia',
        consultorioNumero: 1,
        diagnostico: 'Gonalgia derecha',
        observacion:
          'Se indica omeprazol por antecedente de úlcera. Kinesiología.',
        recetas: [
          {
            farmaco: 'Omeprazol 20 mg',
            unidades: 30,
            dosis: '1 cápsula en ayunas',
            descripcion: 'Protección gástrica',
            estado: 'disponible',
            fechaVencimiento: '2027-07-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Radiografía de rodilla derecha',
            fechaEstudio: '2026-07-01',
            observaciones: 'Sin fractura. Cambios leves de artrosis.',
            condiciones: ['Ulcera peptica'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  // Heller
  {
    pacienteDocumento: 32000006,
    hospital: H2,
    visitas: [
      {
        fecha: '2026-09-18',
        horaInicio: '11:00',
        horaFin: '11:30',
        medicoEmail: 'medico1_heller@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Síndrome febril',
        observacion: 'Se indica dipirona. Control si persiste la fiebre.',
        recetas: [
          {
            farmaco: 'Dipirona 500 mg',
            unidades: 20,
            dosis: '1 comprimido cada 8 h',
            descripcion: 'Fiebre',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-09-18',
            observaciones: 'Leucocitos levemente elevados. Resto normal.',
            condiciones: ['Fiebre'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 33000010,
    hospital: H2,
    visitas: [
      {
        fecha: '2026-06-17',
        horaInicio: '11:00',
        horaFin: '11:30',
        medicoEmail: 'medico2_heller@curita.com',
        especialidad: 'Cardiologia',
        consultorioNumero: 1,
        diagnostico: 'Hipertensión arterial',
        observacion: 'Se inicia enalapril. Control en 30 días.',
        recetas: [
          {
            farmaco: 'Enalapril 10 mg',
            unidades: 30,
            dosis: '1 comprimido cada 24 h',
            descripcion: 'Hipertensión arterial',
            estado: 'disponible',
            fechaVencimiento: '2027-06-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Electrocardiograma',
            fechaEstudio: '2026-06-17',
            observaciones: 'Ritmo sinusal. Sin alteraciones.',
            condiciones: ['Hipertension arterial'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 26700015,
    hospital: H2,
    visitas: [
      {
        fecha: '2026-09-25',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_heller@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Síndrome febril',
        observacion: 'Se indica dipirona. Control si persiste.',
        recetas: [
          {
            farmaco: 'Dipirona 500 mg',
            unidades: 20,
            dosis: '1 comprimido cada 8 h',
            descripcion: 'Fiebre',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-09-25',
            observaciones: 'Sin alteraciones significativas.',
            condiciones: ['Fiebre'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 27500020,
    hospital: H2,
    visitas: [
      {
        fecha: '2026-09-11',
        horaInicio: '09:30',
        horaFin: '10:00',
        medicoEmail: 'medico1_heller@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Diabetes mellitus tipo 2',
        observacion: 'Se inicia metformina. Control con laboratorio.',
        recetas: [
          {
            farmaco: 'Metformina 850 mg',
            unidades: 60,
            dosis: '1 comprimido cada 12 h',
            descripcion: 'Diabetes mellitus tipo 2',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-09-10',
            observaciones: 'Glucemia 142 mg/dl. HbA1c 7,1 %.',
            condiciones: ['Diabetes mellitus tipo 2'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  // Policlínico Neuquén
  {
    pacienteDocumento: 27000007,
    hospital: H3,
    visitas: [
      {
        fecha: '2026-10-06',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_policlinico@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Embarazo de 12 semanas',
        observacion: 'Control prenatal. Se indica paracetamol si hay dolor.',
        recetas: [
          {
            farmaco: 'Paracetamol 500 mg',
            unidades: 30,
            dosis: '1 comprimido cada 8 h',
            descripcion: 'Dolor leve',
            estado: 'disponible',
            fechaVencimiento: '2027-10-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Ecografía obstétrica',
            fechaEstudio: '2026-10-06',
            observaciones: 'Embarazo único. Latido fetal presente.',
            condiciones: ['Embarazo'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 31500012,
    hospital: H3,
    visitas: [
      {
        fecha: '2026-09-09',
        horaInicio: '09:30',
        horaFin: '10:00',
        medicoEmail: 'medico1_policlinico@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Diabetes mellitus tipo 2',
        observacion: 'Se inicia metformina. Control con laboratorio.',
        recetas: [
          {
            farmaco: 'Metformina 850 mg',
            unidades: 60,
            dosis: '1 comprimido cada 12 h',
            descripcion: 'Diabetes mellitus tipo 2',
            estado: 'disponible',
            fechaVencimiento: '2027-09-30',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-09-08',
            observaciones: 'Glucemia 138 mg/dl. Función renal normal.',
            condiciones: ['Diabetes mellitus tipo 2'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 25900017,
    hospital: H3,
    visitas: [
      {
        fecha: '2026-10-20',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_policlinico@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Embarazo de 20 semanas',
        observacion: 'Control prenatal. Paracetamol si hay dolor.',
        recetas: [
          {
            farmaco: 'Paracetamol 500 mg',
            unidades: 30,
            dosis: '1 comprimido cada 8 h',
            descripcion: 'Dolor leve',
            estado: 'disponible',
            fechaVencimiento: '2027-10-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Ecografía obstétrica',
            fechaEstudio: '2026-10-20',
            observaciones:
              'Embarazo único. Crecimiento acorde a edad gestacional.',
            condiciones: ['Embarazo'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  // Centro de Salud Almafuerte
  {
    pacienteDocumento: 26000008,
    hospital: H4,
    visitas: [
      {
        fecha: '2026-07-22',
        horaInicio: '10:00',
        horaFin: '10:30',
        medicoEmail: 'medico2_almafuerte@curita.com',
        especialidad: 'Traumatologia',
        consultorioNumero: 1,
        diagnostico: 'Lumbalgia mecánica',
        observacion:
          'Se indica analgesia y kinesiología. Antecedente de úlcera péptica.',
        recetas: [
          {
            farmaco: 'Omeprazol 20 mg',
            unidades: 30,
            dosis: '1 cápsula en ayunas',
            descripcion: 'Protección gástrica',
            estado: 'disponible',
            fechaVencimiento: '2027-07-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Radiografía de columna lumbar',
            fechaEstudio: '2026-07-22',
            observaciones: 'Cambios degenerativos leves. Sin fractura.',
            condiciones: ['Ulcera peptica'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 23200013,
    hospital: H4,
    visitas: [
      {
        fecha: '2026-10-13',
        horaInicio: '09:00',
        horaFin: '09:30',
        medicoEmail: 'medico1_almafuerte@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Alergia a penicilina',
        observacion: 'Se evitan betalactámicos. Tratamiento sintomático.',
        recetas: [
          {
            farmaco: 'Dipirona 500 mg',
            unidades: 20,
            dosis: '1 comprimido cada 8 h',
            descripcion: 'Dolor',
            estado: 'disponible',
            fechaVencimiento: '2027-10-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Laboratorio completo',
            fechaEstudio: '2026-10-12',
            observaciones: 'Sin alteraciones significativas.',
            condiciones: ['Alergia a penicilina'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
  {
    pacienteDocumento: 30200018,
    hospital: H4,
    visitas: [
      {
        fecha: '2026-08-19',
        horaInicio: '09:30',
        horaFin: '10:00',
        medicoEmail: 'medico1_almafuerte@curita.com',
        especialidad: 'Clinica medica',
        consultorioNumero: 1,
        diagnostico: 'Asma bronquial',
        observacion: 'Se indica salbutamol a demanda.',
        recetas: [
          {
            farmaco: 'Salbutamol 100 mcg',
            unidades: 1,
            dosis: '2 inhalaciones cada 6 h si hay crisis',
            descripcion: 'Asma',
            estado: 'disponible',
            fechaVencimiento: '2027-08-31',
          },
        ],
        estudios: [
          {
            descripcion: 'Espirometría',
            fechaEstudio: '2026-08-19',
            observaciones: 'Obstrucción leve reversible.',
            condiciones: ['Asma'],
            estado: 'aceptado',
          },
        ],
      },
    ],
  },
];

export type TurnoDisponibleSeed = {
  /** Nombre exacto del hospital en `hospital.nombre`. */
  hospital: string;
  medicoEmail: string;
  /** Nombre de `especialidad.nombre`; debe coincidir con la del médico. */
  especialidad: string;
  consultorioNumero: number;
  /** Fecha ISO (`YYYY-MM-DD`). */
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado: 'disponible' | 'inactivo';
};

/** Suma minutos a una hora `HH:MM` y devuelve `HH:MM`. */
function sumarMinutos(hora: string, minutos: number): string {
  const [horas, mins] = hora.split(':').map(Number);
  const total = horas * 60 + mins + minutos;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function slots(
  horas: string[],
  duracionMinutos: number,
): Array<{ horaInicio: string; horaFin: string }> {
  return horas.map((horaInicio) => ({
    horaInicio,
    horaFin: sumarMinutos(horaInicio, duracionMinutos),
  }));
}

const SEMANA_CASTRO = [
  '2026-12-07',
  '2026-12-08',
  '2026-12-09',
  '2026-12-10',
  '2026-12-11',
  '2026-12-14',
  '2026-12-15',
  '2026-12-16',
  '2026-12-17',
  '2026-12-18',
];

const DIAS_RESTO = [
  '2026-12-03',
  '2026-12-04',
  '2026-12-07',
  '2026-12-08',
  '2026-12-09',
];

const MANANA_30 = slots(
  ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30'],
  30,
);
const MANANA_4 = slots(['09:00', '09:30', '10:00', '10:30'], 30);
const TARDE_4 = slots(['11:00', '11:30', '12:00', '12:30'], 30);
const TARDE_CARDIO = slots(['14:00', '14:30', '15:00', '15:30'], 30);

function turnosDe(
  hospital: string,
  medicoEmail: string,
  especialidad: string,
  consultorioNumero: number,
  fechas: string[],
  franjas: Array<{ horaInicio: string; horaFin: string }>,
  estado: TurnoDisponibleSeed['estado'] = 'disponible',
): TurnoDisponibleSeed[] {
  return fechas.flatMap((fecha) =>
    franjas.map((franja) => ({
      hospital,
      medicoEmail,
      especialidad,
      consultorioNumero,
      fecha,
      horaInicio: franja.horaInicio,
      horaFin: franja.horaFin,
      estado,
    })),
  );
}

export const TURNOS_DISPONIBLES_SEED: TurnoDisponibleSeed[] = [
  // Castro: medicina general en las dos semanas fuertes de diciembre.
  ...turnosDe(
    H0,
    'medico1_castro@curita.com',
    'Clinica medica',
    1,
    SEMANA_CASTRO,
    MANANA_30,
  ),
  // Las otras especialidades del Castro completan la oferta sin competir por
  // el consultorio 1 en el mismo horario.
  ...turnosDe(
    H0,
    'medico2_castro@curita.com',
    'Cardiologia',
    2,
    ['2026-12-09', '2026-12-16'],
    TARDE_CARDIO,
  ),
  ...turnosDe(
    H0,
    'medico3_castro@curita.com',
    'Pediatria',
    2,
    ['2026-12-10', '2026-12-17'],
    MANANA_4,
  ),
  // Tanda inactiva para demostrar la publicación desde el calendario.
  ...turnosDe(
    H0,
    'medico1_castro@curita.com',
    'Clinica medica',
    1,
    ['2026-12-21', '2026-12-22', '2026-12-23'],
    MANANA_4,
    'inactivo',
  ),
  // Resto de los hospitales: dos médicos, dos especialidades y horarios
  // escalonados para que no se pisen en el único consultorio.
  ...turnosDe(
    H1,
    'medico1_bouquet@curita.com',
    'Clinica medica',
    1,
    DIAS_RESTO,
    MANANA_4,
  ),
  ...turnosDe(
    H1,
    'medico2_bouquet@curita.com',
    'Traumatologia',
    1,
    DIAS_RESTO,
    TARDE_4,
  ),
  ...turnosDe(
    H2,
    'medico1_heller@curita.com',
    'Clinica medica',
    1,
    DIAS_RESTO,
    MANANA_4,
  ),
  ...turnosDe(
    H2,
    'medico2_heller@curita.com',
    'Cardiologia',
    1,
    DIAS_RESTO,
    TARDE_4,
  ),
  ...turnosDe(
    H3,
    'medico1_policlinico@curita.com',
    'Clinica medica',
    1,
    DIAS_RESTO,
    MANANA_4,
  ),
  ...turnosDe(
    H3,
    'medico2_policlinico@curita.com',
    'Pediatria',
    1,
    DIAS_RESTO,
    TARDE_4,
  ),
  ...turnosDe(
    H4,
    'medico1_almafuerte@curita.com',
    'Clinica medica',
    1,
    DIAS_RESTO,
    MANANA_4,
  ),
  ...turnosDe(
    H4,
    'medico2_almafuerte@curita.com',
    'Traumatologia',
    1,
    DIAS_RESTO,
    TARDE_4,
  ),
];
