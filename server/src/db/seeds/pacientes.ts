/**
 * Pacientes de demostracion para la vista Pacientes del dashboard.
 *
 * A diferencia de `USUARIOS_SEED`, estos son pacientes sin cuenta de usuario:
 * solo persona + paciente (el port del paciente tiene su propia cuenta con rol
 * `PACIENTE`, sembrada en `usuarios.ts`). Son datos de negocio para que el
 * listado no arranque vacio, y el seed es idempotente por `numero_documento`
 * (constraint UNIQUE de `persona`).
 */

export type PacienteSeed = {
  nombre: string;
  apellido: string;
  /** Clave natural del seed: contra este campo se hace idempotente. */
  numeroDocumento: number;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  /** Fecha ISO (`YYYY-MM-DD`) porque `persona.fecha_nacimiento` es un `date`. */
  fechaNacimiento: string;
  telefono?: string;
  /** Sin email: `persona.email` tiene un indice unico por `lower(email)`. */
  email?: string | null;
  domicilio?: string;
  obraSocial?: string;
};

export const PACIENTES_SEED: PacienteSeed[] = [
  {
    nombre: 'Martín',
    apellido: 'Lagos',
    numeroDocumento: 28000001,
    sexo: 'Masculino',
    fechaNacimiento: '1978-05-14',
    telefono: '+54 299 155-7101',
    domicilio: 'Roca 1020',
    obraSocial: 'OSDE',
  },
  {
    nombre: 'Sofía',
    apellido: 'Ponce',
    numeroDocumento: 34000002,
    sexo: 'Femenino',
    fechaNacimiento: '1992-09-03',
    telefono: '+54 299 155-7102',
    domicilio: 'Hipólito Yrigoyen 540',
    obraSocial: 'PAMI',
  },
  {
    nombre: 'Joaquín',
    apellido: 'Ferreyra',
    numeroDocumento: 31000003,
    sexo: 'Masculino',
    fechaNacimiento: '1966-11-27',
    telefono: '+54 299 155-7103',
    domicilio: 'Láinez 890',
    obraSocial: 'IOMA',
  },
  {
    nombre: 'Valentina',
    apellido: 'Ríos',
    numeroDocumento: 22500004,
    sexo: 'Femenino',
    fechaNacimiento: '1985-02-19',
    telefono: '+54 299 155-7104',
    domicilio: 'Bv. Mosconi 330',
    obraSocial: 'OSEP',
  },
];
