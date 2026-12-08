import type { Hospital } from '@/types/hospital';

/** Fixtures compartidos por las stories de `/dashboard/hospitales`. */

export const HOSPITALES_MOCK: Hospital[] = [
  {
    id: 'ho-1',
    nombre: 'Hospital Central',
    cuit: '30712345671',
    logoUrl: '/logos/11111111111111111111111111111111/hospital-logo.png',
    telefono: '+54 299 444-1000',
    email: 'contacto@hospitalcentral.org',
    direccion: 'Av. Argentina 100',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
    minutosTolerancia: 0,
    fechaBaja: null,
  },
  {
    id: 'ho-2',
    nombre: 'Clínica del Valle',
    cuit: '30712345663',
    logoUrl: '/logos/22222222222222222222222222222222/hospital-logo.png',
    telefono: null,
    email: 'admin@clinicadelvalle.com.ar',
    direccion: 'Ruta 22 km 1234',
    ciudad: 'Cipolletti',
    provincia: 'Río Negro',
    minutosTolerancia: 15,
    fechaBaja: null,
  },
  {
    id: 'ho-3',
    nombre: 'Sanatorio del Sur',
    cuit: '30712345698',
    logoUrl: '/logos/33333333333333333333333333333333/hospital-logo.png',
    telefono: '+54 297 422-5050',
    email: null,
    direccion: null,
    ciudad: null,
    provincia: null,
    minutosTolerancia: 0,
    fechaBaja: null,
  },
];

/** Hospital dado de baja lógica (para la story con reactivación). */
export const HOSPITAL_DE_BAJA_MOCK: Hospital = {
  id: 'ho-4',
  nombre: 'Policlínico del Oeste',
  cuit: '30712345610',
  logoUrl: '/logos/44444444444444444444444444444444/hospital-logo.png',
  telefono: '+54 298 445-9090',
  email: null,
  direccion: 'Belgrano 400',
  ciudad: 'Zapala',
  provincia: 'Neuquén',
  minutosTolerancia: 0,
  fechaBaja: '2026-08-14T15:30:00.000Z',
};

export const HOSPITALES_CON_BAJA_MOCK: Hospital[] = [
  ...HOSPITALES_MOCK,
  HOSPITAL_DE_BAJA_MOCK,
];
