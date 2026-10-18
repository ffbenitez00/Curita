import type { Paciente } from '@/types/paciente';

/** Fixtures compartidos por las stories de `/dashboard/pacientes`. */

export const PACIENTES_MOCK: Paciente[] = [
  {
    idPersona: 'pe-1',
    nombre: 'Ana',
    apellido: 'Destéfano',
    numeroDocumento: 30123456,
    fechaNacimiento: '1995-04-12',
    sexo: 'Femenino',
    telefono: '+54 299 555-0001',
    email: 'ana.destefano@example.com',
    domicilio: 'Av. Argentina 100',
    obraSocial: 'OSDE',
  },
  {
    idPersona: 'pe-2',
    nombre: 'Martín',
    apellido: 'González',
    numeroDocumento: 28765432,
    fechaNacimiento: '1988-11-03',
    sexo: 'Masculino',
    telefono: null,
    email: 'martin.gonzalez@example.com',
    domicilio: 'Ruta 22 km 1234',
    obraSocial: 'PAMI',
  },
  {
    idPersona: 'pe-3',
    nombre: 'Julia',
    apellido: 'Ríos',
    numeroDocumento: 40123456,
    fechaNacimiento: null,
    sexo: 'Otro',
    telefono: '+54 299 555-0002',
    email: null,
    domicilio: null,
    obraSocial: null,
  },
];
