import type { Especialidad, Profesional } from '@/types/profesional';

/** Fixtures compartidos por las stories de `/dashboard/profesionales`. */

export const ESPECIALIDADES_MOCK: Especialidad[] = [
  { id: 'es-1', nombre: 'Cardiología' },
  { id: 'es-2', nombre: 'Clínica general' },
  { id: 'es-3', nombre: 'Pediatría' },
  { id: 'es-4', nombre: 'Traumatología' },
];

export const PROFESIONALES_MOCK: Profesional[] = [
  {
    idPersona: 'pe-1',
    nombre: 'Laura',
    apellido: 'Ferreyra',
    numeroDocumento: 30111222,
    tipo: 'medico',
    especialidadIds: ['es-1', 'es-2'],
  },
  {
    idPersona: 'pe-2',
    nombre: 'Diego',
    apellido: 'Álvarez',
    numeroDocumento: 30222333,
    tipo: 'medico',
    especialidadIds: ['es-3'],
  },
  {
    idPersona: 'pe-3',
    nombre: 'Florencia',
    apellido: 'Méndez',
    numeroDocumento: 30333444,
    tipo: 'enfermero',
    especialidadIds: [],
  },
  {
    idPersona: 'pe-4',
    nombre: 'Ramiro',
    apellido: 'Paz',
    numeroDocumento: 30444555,
    tipo: 'farmaceuta',
    especialidadIds: [],
  },
];
