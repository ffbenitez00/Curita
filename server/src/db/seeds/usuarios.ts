/**
 * Usuarios de demostracion, uno por rol.
 *
 * A diferencia del resto de los seeds, este crea datos de negocio y no
 * catalogo: son las cuentas que hacen posible recorrer las ocho vistas sin
 * dar de alta nada a mano.
 *
 * Contrapartida de la decision original del plan ("`persona` y `usuario` ya
 * tienen datos de arranque y son datos reales, no catalogo"): sin un usuario
 * por rol no hay forma de verificar autorizacion, y el unico admin global del
 * sistema se crea por registro, no por seed.
 *
 * Todos comparten la misma password de demostracion. Es un seed de desarrollo:
 * si se corre contra un entorno real, hay que cambiar `PASSWORD_SEED`.
 */

import { ROLES, type RolNombre } from '../../modules/rol/rol.constants.js';
import { HOSPITALES_SEED } from '../seed-data.js';

/** Password compartida por los ocho usuarios de demostracion. */
export const PASSWORD_SEED = 'CuritaDemo1234';

/** Subtipos que cuelgan de `profesional` y exigen matricula. */
export const SUBTIPOS_PROFESIONALES_SEED = [
  'medico',
  'enfermero',
  'farmaceuta',
] as const;

export type SubtipoProfesionalSeed =
  (typeof SUBTIPOS_PROFESIONALES_SEED)[number];

export type UsuarioSeed = {
  rol: RolNombre;
  /** Clave natural del seed: es contra este campo que se hace idempotente. */
  email: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  /** Fecha ISO (`YYYY-MM-DD`) porque `persona.fecha_nacimiento` es un `date`. */
  fechaNacimiento: string;
  telefono: string;
  domicilio: string;
  /**
   * Nombre exacto del hospital en la tabla `hospital`, o `null` para una
   * asignacion global. Los ids son `gen_random_uuid()`, asi que se resuelve
   * contra la tabla en vez de hardcodear un id.
   */
  hospital: string | null;
  /** Presente solo en los roles profesionales. */
  subtipoProfesional?: SubtipoProfesionalSeed;
  /** Matricula profesional. Obligatoria si hay `subtipoProfesional`. */
  numeroMatricula?: string;
};

export const USUARIOS_SEED = [
  {
    // El super admin global se crea por registro (sign-up + seed del rol), no
    // por el seed de catalogo. Los datos personales declaran aca son los que
    // tiene hoy: si la base se resetea, el seed reconstruye la misma persona.
    rol: ROLES.SUPER_ADMIN,
    email: 'admin@curita.com',
    nombre: 'Administrador',
    apellido: 'Curita',
    numeroDocumento: 30000000,
    sexo: 'Masculino',
    fechaNacimiento: '1980-04-12',
    telefono: '+54 299 400-0001',
    domicilio: 'Av. Argentina 1200',
    hospital: null,
  },
  {
    rol: ROLES.HOSPITAL_ADMIN,
    email: 'admin-hospital@curita.com',
    nombre: 'Elena',
    apellido: 'Giménez',
    numeroDocumento: 90000001,
    sexo: 'Femenino',
    fechaNacimiento: '1985-09-30',
    telefono: '+54 299 400-0002',
    domicilio: 'Av. Neuquén 1450',
    hospital: HOSPITALES_SEED[0].nombre,
  },
  {
    rol: ROLES.MEDICO,
    email: 'medico@curita.com',
    nombre: 'Diego',
    apellido: 'Ramírez',
    numeroDocumento: 90000002,
    sexo: 'Masculino',
    fechaNacimiento: '1979-01-25',
    telefono: '+54 299 400-0003',
    domicilio: 'Intendente Alarcón 780',
    hospital: HOSPITALES_SEED[0].nombre,
    subtipoProfesional: 'medico',
    numeroMatricula: 'MP-90001',
  },
  {
    rol: ROLES.ENFERMERO,
    email: 'enfermero@curita.com',
    nombre: 'Lucía',
    apellido: 'Paredes',
    numeroDocumento: 90000003,
    sexo: 'Femenino',
    fechaNacimiento: '1991-06-18',
    telefono: '+54 299 400-0004',
    domicilio: 'Av. Rawson 320',
    hospital: HOSPITALES_SEED[0].nombre,
    subtipoProfesional: 'enfermero',
    numeroMatricula: 'LE-90002',
  },
  {
    rol: ROLES.FARMACEUTA,
    email: 'farmaceuta@curita.com',
    nombre: 'Bruno',
    apellido: 'Chávez',
    numeroDocumento: 90000004,
    sexo: 'Masculino',
    fechaNacimiento: '1988-11-03',
    telefono: '+54 299 400-0005',
    domicilio: 'Av. Libertador 2240',
    hospital: HOSPITALES_SEED[0].nombre,
    subtipoProfesional: 'farmaceuta',
    numeroMatricula: 'COL-90003',
  },
  // Un farmaceutico por cada hospital restante: sin esto solo la farmacia del
  // hospital 0 tiene quien dispense, y el stock de los demas hospitales queda
  // de adorno en la demo.
  {
    rol: ROLES.FARMACEUTA,
    email: 'farmaceuta.bouquet@curita.com',
    nombre: 'Camila',
    apellido: 'Sosa',
    numeroDocumento: 90000008,
    sexo: 'Femenino',
    fechaNacimiento: '1990-02-11',
    telefono: '+54 299 400-0009',
    domicilio: 'Av. Olascoaga 1420',
    hospital: HOSPITALES_SEED[1].nombre,
    subtipoProfesional: 'farmaceuta',
    numeroMatricula: 'COL-90004',
  },
  {
    rol: ROLES.FARMACEUTA,
    email: 'farmaceuta.heller@curita.com',
    nombre: 'Nicolás',
    apellido: 'Vera',
    numeroDocumento: 90000009,
    sexo: 'Masculino',
    fechaNacimiento: '1987-07-05',
    telefono: '+54 299 400-0010',
    domicilio: 'Bv. Pérez Novella 260',
    hospital: HOSPITALES_SEED[2].nombre,
    subtipoProfesional: 'farmaceuta',
    numeroMatricula: 'COL-90005',
  },
  {
    rol: ROLES.FARMACEUTA,
    email: 'farmaceuta.policlinico@curita.com',
    nombre: 'Gabriela',
    apellido: 'Funes',
    numeroDocumento: 90000010,
    sexo: 'Femenino',
    fechaNacimiento: '1993-10-22',
    telefono: '+54 299 400-0011',
    domicilio: 'Av. Argentina 690',
    hospital: HOSPITALES_SEED[3].nombre,
    subtipoProfesional: 'farmaceuta',
    numeroMatricula: 'COL-90006',
  },
  {
    rol: ROLES.FARMACEUTA,
    email: 'farmaceuta.sanatorio@curita.com',
    nombre: 'Ramiro',
    apellido: 'Quiroga',
    numeroDocumento: 90000011,
    sexo: 'Masculino',
    fechaNacimiento: '1984-12-01',
    telefono: '+54 299 400-0012',
    domicilio: 'Rivadavia 305',
    hospital: HOSPITALES_SEED[4].nombre,
    subtipoProfesional: 'farmaceuta',
    numeroMatricula: 'COL-90007',
  },
  {
    rol: ROLES.RECEPCIONISTA,
    email: 'recepcionista@curita.com',
    nombre: 'Paula',
    apellido: 'Noguera',
    numeroDocumento: 90000005,
    sexo: 'Femenino',
    fechaNacimiento: '1995-03-08',
    telefono: '+54 299 400-0006',
    domicilio: 'Av. Colón 450',
    hospital: HOSPITALES_SEED[0].nombre,
  },
  {
    // El auditor tiene permisos de solo lectura en todo el sistema pero no
    // opera en un hospital concreto, asi que va global.
    rol: ROLES.AUDITOR,
    email: 'auditor@curita.com',
    nombre: 'Héctor',
    apellido: 'Salas',
    numeroDocumento: 90000006,
    sexo: 'Masculino',
    fechaNacimiento: '1972-07-21',
    telefono: '+54 299 400-0007',
    domicilio: 'Av. San Martín 1120',
    hospital: null,
  },
  {
    // El paciente tambien va global: es el unico rol que entra al port, y el
    // port no se ata a un hospital.
    rol: ROLES.PACIENTE,
    email: 'paciente@curita.com',
    nombre: 'Ana',
    apellido: 'Destéfano',
    numeroDocumento: 90000007,
    sexo: 'Femenino',
    fechaNacimiento: '1990-12-02',
    telefono: '+54 299 400-0008',
    domicilio: 'Bv. Corrientes 990',
    hospital: null,
  },
] satisfies UsuarioSeed[];
