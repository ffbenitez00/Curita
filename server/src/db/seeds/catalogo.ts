/**
 * Catalogo de salud: especialidades medicas y condiciones de salud.
 *
 * Pocas filas a proposito: son las que hacen falta para que las pantallas de
 * profesionales y estudios tengan con que trabajar, no un catalogo real.
 */

export type EspecialidadSeed = {
  nombre: string;
  descripcion: string;
};

export type CondicionSeed = {
  nombre: string;
  tipo: string;
  descripcion: string;
};

export const ESPECIALIDADES_SEED = [
  {
    nombre: 'Clinica medica',
    descripcion: 'Atencion general de adultos.',
  },
  {
    nombre: 'Pediatria',
    descripcion: 'Atencion de menores de 18 anos.',
  },
  {
    nombre: 'Cardiologia',
    descripcion: 'Enfermedades del corazon y la circulacion.',
  },
  {
    nombre: 'Traumatologia',
    descripcion: 'Lesiones del aparato locomotor.',
  },
  {
    nombre: 'Farmacia clinica',
    descripcion: 'Seguimiento farmacologico del paciente.',
  },
] satisfies EspecialidadSeed[];

export const CONDICIONES_SEED = [
  {
    nombre: 'Hipertension arterial',
    tipo: 'Cronica',
    descripcion: 'Elevacion sostenida de la presion arterial.',
  },
  {
    nombre: 'Diabetes mellitus tipo 2',
    tipo: 'Cronica',
    descripcion: 'Hiperglicemia por resistencia a la insulina.',
  },
  {
    nombre: 'Asma',
    tipo: 'Respiratoria',
    descripcion: 'Obstruccion variable de las vias aereas.',
  },
  {
    nombre: 'Fiebre',
    tipo: 'Signo',
    descripcion: 'Aumento de la temperatura corporal.',
  },
  {
    nombre: 'Alergia a penicilina',
    tipo: 'Alergia',
    descripcion: 'Reaccion inmunitaria a la penicilina.',
  },
  {
    nombre: 'Ulcera peptica',
    tipo: 'Digestiva',
    descripcion: 'Lesion de la mucosa gastrica o duodenal.',
  },
  {
    nombre: 'Insuficiencia renal',
    tipo: 'Cronica',
    descripcion: 'Disminucion de la capacidad de filtrar la sangre.',
  },
  {
    nombre: 'Embarazo',
    tipo: 'Fisiologica',
    descripcion: 'Periodo de gestacion.',
  },
  {
    nombre: 'Hipotension arterial',
    tipo: 'Cardiovascular',
    descripcion: 'Presion arterial baja de manera sostenida.',
  },
  {
    nombre: 'Hemorragia gastrointestinal',
    tipo: 'Aguda',
    descripcion: 'Sangrado en el tracto digestivo.',
  },
] satisfies CondicionSeed[];
