import type { Condicion } from '@/types/condicion';
import type { FarmacoListado } from '@/types/farmaco';

/** Fixtures compartidos por las stories de `/dashboard/condiciones`. */

export const CONDICIONES_MOCK: Condicion[] = [
  {
    id: 'co-1',
    nombre: 'Alergia a penicilina',
    tipo: 'Alergia',
    descripcion: 'Reacción inmunitaria a la penicilina.',
    ultimaModificacion: {
      idUsuario: 'us-1',
      usuarioNombre: 'Ana',
      usuarioApellido: 'Pérez',
      idHospital: 'h-1',
      hospitalNombre: 'Hospital Norte',
      fecha: '2026-10-18T14:30:00.000Z',
    },
    contraindicadoEn: [{ id: 'fa-1', nombreComercial: 'Amoxicilina 500 mg' }],
  },
  {
    id: 'co-2',
    nombre: 'Asma',
    tipo: 'Respiratoria',
    descripcion: 'Obstrucción variable de las vías aéreas.',
    ultimaModificacion: {
      idUsuario: 'us-2',
      usuarioNombre: 'Bruno',
      usuarioApellido: 'Gómez',
      idHospital: null,
      hospitalNombre: null,
      fecha: '2026-10-17T09:15:00.000Z',
    },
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
    ultimaModificacion: {
      idUsuario: null,
      usuarioNombre: null,
      usuarioApellido: null,
      idHospital: null,
      hospitalNombre: null,
      fecha: '2026-01-10T12:00:00.000Z',
    },
    contraindicadoEn: [],
  },
];

export const FARMACOS_MOCK: FarmacoListado[] = [
  {
    id: 'fa-1',
    nombreComercial: 'Amoxicilina 500 mg',
    gtin: '77900000000003',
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
    gtin: '77900000000002',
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
    gtin: '77900000000001',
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
    gtin: '77900000000009',
    descripcion: null,
    presentacion: 'inhalador',
    cantidad: 1,
    unidad: 'inhalador',
    laboratorio: 'Glaxo',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
];
