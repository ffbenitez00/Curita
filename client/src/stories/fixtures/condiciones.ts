import type { Condicion } from '@/types/condicion';
import type { FarmacoListado } from '@/types/farmaco';

/** Fixtures compartidos por las stories de `/dashboard/condiciones`. */

export const CONDICIONES_MOCK: Condicion[] = [
  {
    id: 'co-1',
    nombre: 'Alergia a penicilina',
    tipo: 'Alergia',
    descripcion: 'Reacción inmunitaria a la penicilina.',
    contraindicadoEn: [{ id: 'fa-1', nombreComercial: 'Amoxicilina 500 mg' }],
  },
  {
    id: 'co-2',
    nombre: 'Asma',
    tipo: 'Respiratoria',
    descripcion: 'Obstrucción variable de las vías aéreas.',
    contraindicadoEn: [
      { id: 'fa-2', nombreComercial: 'Ibuprofeno 400 mg' },
      { id: 'fa-3', nombreComercial: 'Paracetamol 500 mg' },
    ],
  },
  {
    id: 'co-3',
    nombre: 'Diabetes mellitus tipo 2',
    tipo: 'Crónica',
    descripcion: 'Hiperglucemia por resistencia a la insulina.',
    contraindicadoEn: [],
  },
];

export const FARMACOS_MOCK: FarmacoListado[] = [
  {
    id: 'fa-1',
    nombreComercial: 'Amoxicilina 500 mg',
    descripcion: null,
    presentacion: 'cápsulas',
    cantidad: 20,
    unidad: 'cápsulas',
    laboratorio: 'Roemmers',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
  {
    id: 'fa-2',
    nombreComercial: 'Ibuprofeno 400 mg',
    descripcion: null,
    presentacion: 'comprimidos',
    cantidad: 20,
    unidad: 'comprimidos',
    laboratorio: 'Bago',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
  {
    id: 'fa-3',
    nombreComercial: 'Paracetamol 500 mg',
    descripcion: null,
    presentacion: 'comprimidos',
    cantidad: 30,
    unidad: 'comprimidos',
    laboratorio: 'Bayer',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
  {
    id: 'fa-4',
    nombreComercial: 'Salbutamol 100 mcg',
    descripcion: null,
    presentacion: 'inhalador',
    cantidad: 1,
    unidad: 'inhalador',
    laboratorio: 'Glaxo',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
];
