/**
 * Usuarios de demostración, con personal para todos los hospitales.
 *
 * A diferencia del resto de los seeds, este crea datos de negocio y no
 * catálogo: son las cuentas que hacen posible recorrer las vistas sin dar de
 * alta nada a mano.
 *
 * Cada hospital recibe, como mínimo:
 * - un administrador (`HOSPITAL_ADMIN`),
 * - dos médicos con una especialidad distinta cada uno,
 * - un farmacéutico (`FARMACEUTA`),
 * - un recepcionista (`RECEPCIONISTA`),
 * - un enfermero (`ENFERMERO`).
 *
 * Los correos siguen el formato `rolNum_hospital@curita.com` (por ejemplo
 * `medico1_castro@curita.com`). Las excepciones son el super administrador y
 * las cuentas de pacientes, que no pertenecen a un hospital concreto.
 *
 * Todos comparten la misma password de demostración. Es un seed de desarrollo:
 * si se corre contra un entorno real, hay que cambiar `PASSWORD_SEED`.
 */

import { ROLES, type RolNombre } from '../../modules/rol/rol.constants.js';
import { HOSPITALES_SEED } from '../seed-data.js';

/** Password compartida por las cuentas de demostración. */
export const PASSWORD_SEED = 'CuritaDemo1234';

/** Subtipos que cuelgan de `profesional` y exigen matrícula. */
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
   * asignación global. Los ids son `gen_random_uuid()`, así que se resuelve
   * contra la tabla en vez de hardcodear un id.
   */
  hospital: string | null;
  /** Presente solo en los roles profesionales. */
  subtipoProfesional?: SubtipoProfesionalSeed;
  /** Matrícula profesional. Obligatoria si hay `subtipoProfesional`. */
  numeroMatricula?: string;
  /** Especialidades del médico, por nombre de `especialidad.nombre`. */
  especialidades?: string[];
};

/** Personal base de un hospital, sin los datos que dependen del hospital. */
type PersonalSeed = {
  rol: RolNombre;
  /** Prefijo del correo: `admin`, `medico`, `farmacia`, `recepcion`, etc. */
  prefijoEmail: string;
  nombre: string;
  apellido: string;
  sexo: 'Masculino' | 'Femenino';
  fechaNacimiento: string;
  telefono: string;
  domicilio: string;
  subtipoProfesional?: SubtipoProfesionalSeed;
  especialidades?: string[];
};

/**
 * Personal por hospital, en el orden en que se asigna el número del correo.
 *
 * El Castro va primero porque es el hospital de la demo principal: medicina
 * general, cardiología y pediatría cubren los turnos de las semanas del 7 y 14
 * de diciembre.
 */
const PERSONAL_POR_HOSPITAL: PersonalSeed[][] = [
  // Hospital Provincial Neuquén Dr. Eduardo Castro Rendón
  [
    {
      rol: ROLES.HOSPITAL_ADMIN,
      prefijoEmail: 'admin',
      nombre: 'Elena',
      apellido: 'Giménez',
      sexo: 'Femenino',
      fechaNacimiento: '1985-09-30',
      telefono: '+54 299 400-0001',
      domicilio: 'Av. Neuquén 1450',
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Diego',
      apellido: 'Ramírez',
      sexo: 'Masculino',
      fechaNacimiento: '1979-01-25',
      telefono: '+54 299 400-0002',
      domicilio: 'Intendente Alarcón 780',
      subtipoProfesional: 'medico',
      especialidades: ['Clinica medica'],
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Mariana',
      apellido: 'Ferreyra',
      sexo: 'Femenino',
      fechaNacimiento: '1983-06-12',
      telefono: '+54 299 400-0003',
      domicilio: 'Av. Olascoaga 1120',
      subtipoProfesional: 'medico',
      especialidades: ['Cardiologia'],
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Pablo',
      apellido: 'Benítez',
      sexo: 'Masculino',
      fechaNacimiento: '1987-03-05',
      telefono: '+54 299 400-0004',
      domicilio: 'Rivadavia 640',
      subtipoProfesional: 'medico',
      especialidades: ['Pediatria'],
    },
    {
      rol: ROLES.FARMACEUTA,
      prefijoEmail: 'farmacia',
      nombre: 'Bruno',
      apellido: 'Chávez',
      sexo: 'Masculino',
      fechaNacimiento: '1988-11-03',
      telefono: '+54 299 400-0005',
      domicilio: 'Av. Libertador 2240',
      subtipoProfesional: 'farmaceuta',
    },
    {
      rol: ROLES.RECEPCIONISTA,
      prefijoEmail: 'recepcion',
      nombre: 'Paula',
      apellido: 'Noguera',
      sexo: 'Femenino',
      fechaNacimiento: '1995-03-08',
      telefono: '+54 299 400-0006',
      domicilio: 'Av. Colón 450',
    },
    {
      rol: ROLES.ENFERMERO,
      prefijoEmail: 'enfermero',
      nombre: 'Lucía',
      apellido: 'Paredes',
      sexo: 'Femenino',
      fechaNacimiento: '1991-06-18',
      telefono: '+54 299 400-0007',
      domicilio: 'Av. Rawson 320',
      subtipoProfesional: 'enfermero',
    },
    {
      // El trigger `validar_usuario_rol_alcance` solo admite globales a
      // SUPER_ADMIN y PACIENTE, así que la auditoría se ancla al hospital de
      // la demo principal.
      rol: ROLES.AUDITOR,
      prefijoEmail: 'auditor',
      nombre: 'Héctor',
      apellido: 'Salas',
      sexo: 'Masculino',
      fechaNacimiento: '1972-07-21',
      telefono: '+54 299 400-0091',
      domicilio: 'Av. San Martín 1120',
    },
  ],
  // Hospital Bouquet Roldán
  [
    {
      rol: ROLES.HOSPITAL_ADMIN,
      prefijoEmail: 'admin',
      nombre: 'Andrés',
      apellido: 'Molina',
      sexo: 'Masculino',
      fechaNacimiento: '1981-04-14',
      telefono: '+54 299 400-0011',
      domicilio: 'Av. Olascoaga 1259',
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Sofía',
      apellido: 'Herrera',
      sexo: 'Femenino',
      fechaNacimiento: '1986-08-22',
      telefono: '+54 299 400-0012',
      domicilio: 'Bv. Pérez Novella 340',
      subtipoProfesional: 'medico',
      especialidades: ['Clinica medica'],
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Ramiro',
      apellido: 'Sosa',
      sexo: 'Masculino',
      fechaNacimiento: '1980-12-09',
      telefono: '+54 299 400-0013',
      domicilio: 'Sargento Cabral 870',
      subtipoProfesional: 'medico',
      especialidades: ['Traumatologia'],
    },
    {
      rol: ROLES.FARMACEUTA,
      prefijoEmail: 'farmacia',
      nombre: 'Camila',
      apellido: 'Sosa',
      sexo: 'Femenino',
      fechaNacimiento: '1990-02-11',
      telefono: '+54 299 400-0014',
      domicilio: 'Av. Olascoaga 1420',
      subtipoProfesional: 'farmaceuta',
    },
    {
      rol: ROLES.RECEPCIONISTA,
      prefijoEmail: 'recepcion',
      nombre: 'Nicolás',
      apellido: 'Vera',
      sexo: 'Masculino',
      fechaNacimiento: '1992-05-27',
      telefono: '+54 299 400-0015',
      domicilio: 'Bv. Pérez Novella 260',
    },
    {
      rol: ROLES.ENFERMERO,
      prefijoEmail: 'enfermero',
      nombre: 'Valentina',
      apellido: 'Ríos',
      sexo: 'Femenino',
      fechaNacimiento: '1985-02-19',
      telefono: '+54 299 400-0016',
      domicilio: 'Bv. Mosconi 330',
      subtipoProfesional: 'enfermero',
    },
  ],
  // Hospital Horacio Heller
  [
    {
      rol: ROLES.HOSPITAL_ADMIN,
      prefijoEmail: 'admin',
      nombre: 'Gabriela',
      apellido: 'Funes',
      sexo: 'Femenino',
      fechaNacimiento: '1984-07-03',
      telefono: '+54 299 400-0021',
      domicilio: 'Av. Argentina 690',
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Martín',
      apellido: 'Aguirre',
      sexo: 'Masculino',
      fechaNacimiento: '1978-10-16',
      telefono: '+54 299 400-0022',
      domicilio: 'Av. del Trabajador 640',
      subtipoProfesional: 'medico',
      especialidades: ['Clinica medica'],
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Julieta',
      apellido: 'Medina',
      sexo: 'Femenino',
      fechaNacimiento: '1982-01-29',
      telefono: '+54 299 400-0023',
      domicilio: 'Chubut 220',
      subtipoProfesional: 'medico',
      especialidades: ['Cardiologia'],
    },
    {
      rol: ROLES.FARMACEUTA,
      prefijoEmail: 'farmacia',
      nombre: 'Ramiro',
      apellido: 'Quiroga',
      sexo: 'Masculino',
      fechaNacimiento: '1984-12-01',
      telefono: '+54 299 400-0024',
      domicilio: 'Rivadavia 305',
      subtipoProfesional: 'farmaceuta',
    },
    {
      rol: ROLES.RECEPCIONISTA,
      prefijoEmail: 'recepcion',
      nombre: 'Florencia',
      apellido: 'Bermúdez',
      sexo: 'Femenino',
      fechaNacimiento: '1994-07-12',
      telefono: '+54 299 400-0025',
      domicilio: 'Mitre 460',
    },
    {
      rol: ROLES.ENFERMERO,
      prefijoEmail: 'enfermero',
      nombre: 'Tomás',
      apellido: 'Bustos',
      sexo: 'Masculino',
      fechaNacimiento: '1996-08-09',
      telefono: '+54 299 400-0026',
      domicilio: 'Sargento Cabral 1180',
      subtipoProfesional: 'enfermero',
    },
  ],
  // Policlínico Neuquén
  [
    {
      rol: ROLES.HOSPITAL_ADMIN,
      prefijoEmail: 'admin',
      nombre: 'Ignacio',
      apellido: 'Cardozo',
      sexo: 'Masculino',
      fechaNacimiento: '1971-01-08',
      telefono: '+54 299 400-0031',
      domicilio: 'Bv. Olascoaga 780',
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Agustina',
      apellido: 'Leiva',
      sexo: 'Femenino',
      fechaNacimiento: '1979-09-21',
      telefono: '+54 299 400-0032',
      domicilio: 'Rivadavia 1120',
      subtipoProfesional: 'medico',
      especialidades: ['Clinica medica'],
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Facundo',
      apellido: 'Molina',
      sexo: 'Masculino',
      fechaNacimiento: '1999-12-05',
      telefono: '+54 299 400-0033',
      domicilio: 'Av. del Trabajador 980',
      subtipoProfesional: 'medico',
      especialidades: ['Pediatria'],
    },
    {
      rol: ROLES.FARMACEUTA,
      prefijoEmail: 'farmacia',
      nombre: 'Micaela',
      apellido: 'Bustamante',
      sexo: 'Femenino',
      fechaNacimiento: '2001-05-19',
      telefono: '+54 299 400-0034',
      domicilio: 'Belgrano 315',
      subtipoProfesional: 'farmaceuta',
    },
    {
      rol: ROLES.RECEPCIONISTA,
      prefijoEmail: 'recepcion',
      nombre: 'Sebastián',
      apellido: 'Pedraza',
      sexo: 'Masculino',
      fechaNacimiento: '1990-02-14',
      telefono: '+54 299 400-0035',
      domicilio: 'Sarmiento 640',
    },
    {
      rol: ROLES.ENFERMERO,
      prefijoEmail: 'enfermero',
      nombre: 'Bianca',
      apellido: 'Roldán',
      sexo: 'Femenino',
      fechaNacimiento: '1986-03-27',
      telefono: '+54 299 400-0036',
      domicilio: 'Misiones 890',
      subtipoProfesional: 'enfermero',
    },
  ],
  // Centro de Salud Almafuerte
  [
    {
      rol: ROLES.HOSPITAL_ADMIN,
      prefijoEmail: 'admin',
      nombre: 'Verónica',
      apellido: 'Ledesma',
      sexo: 'Femenino',
      fechaNacimiento: '1976-11-23',
      telefono: '+54 299 400-0041',
      domicilio: 'Av. Mosconi 450',
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Ezequiel',
      apellido: 'Núñez',
      sexo: 'Masculino',
      fechaNacimiento: '1993-08-16',
      telefono: '+54 299 400-0042',
      domicilio: 'Bv. Perón 2050',
      subtipoProfesional: 'medico',
      especialidades: ['Clinica medica'],
    },
    {
      rol: ROLES.MEDICO,
      prefijoEmail: 'medico',
      nombre: 'Lautaro',
      apellido: 'Cabrera',
      sexo: 'Masculino',
      fechaNacimiento: '1968-10-11',
      telefono: '+54 299 400-0043',
      domicilio: 'Av. San Juan 1470',
      subtipoProfesional: 'medico',
      especialidades: ['Traumatologia'],
    },
    {
      rol: ROLES.FARMACEUTA,
      prefijoEmail: 'farmacia',
      nombre: 'Matías',
      apellido: 'Villalba',
      sexo: 'Masculino',
      fechaNacimiento: '1997-04-02',
      telefono: '+54 299 400-0044',
      domicilio: 'Alderete 720',
      subtipoProfesional: 'farmaceuta',
    },
    {
      rol: ROLES.RECEPCIONISTA,
      prefijoEmail: 'recepcion',
      nombre: 'Rocío',
      apellido: 'Medina',
      sexo: 'Femenino',
      fechaNacimiento: '1975-11-30',
      telefono: '+54 299 400-0045',
      domicilio: 'Chubut 220',
    },
    {
      rol: ROLES.ENFERMERO,
      prefijoEmail: 'enfermero',
      nombre: 'Malena',
      apellido: 'Aguirre',
      sexo: 'Femenino',
      fechaNacimiento: '1989-03-17',
      telefono: '+54 299 400-0046',
      domicilio: 'Av. del Trabajador 640',
      subtipoProfesional: 'enfermero',
    },
  ],
];

/** Cuentas globales que no dependen de un hospital. */
const USUARIOS_GLOBALES: UsuarioSeed[] = [
  {
    // El super admin global se crea por registro (sign-up + seed del rol), no
    // por el seed de catálogo. Los datos personales declarados acá son los que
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
    // El paciente también va global: es el único rol que entra al portal, y el
    // portal no se ata a un hospital.
    rol: ROLES.PACIENTE,
    email: 'paciente@curita.com',
    nombre: 'Ana',
    apellido: 'Destéfano',
    numeroDocumento: 90000192,
    sexo: 'Femenino',
    fechaNacimiento: '1990-12-02',
    telefono: '+54 299 400-0092',
    domicilio: 'Bv. Corrientes 990',
    hospital: null,
  },
];

/**
 * Resuelve el número de correo por rol y arma la cuenta de cada integrante del
 * personal. El documento sale del índice del hospital y del orden dentro del
 * hospital, así que es estable entre corridas.
 */
function personalDeHospital(
  hospital: (typeof HOSPITALES_SEED)[number],
  indiceHospital: number,
): UsuarioSeed[] {
  const contador = new Map<string, number>();

  return PERSONAL_POR_HOSPITAL[indiceHospital].map((item, indice) => {
    const numero = (contador.get(item.prefijoEmail) ?? 0) + 1;
    contador.set(item.prefijoEmail, numero);

    const numeroDocumento = 90000100 + indiceHospital * 10 + indice + 1;
    const numeroMatricula =
      item.subtipoProfesional === 'medico'
        ? `MP-${numeroDocumento}`
        : item.subtipoProfesional === 'enfermero'
          ? `LE-${numeroDocumento}`
          : item.subtipoProfesional === 'farmaceuta'
            ? `COL-${numeroDocumento}`
            : undefined;

    return {
      rol: item.rol,
      email: `${item.prefijoEmail}${numero}_${hospital.slug}@curita.com`,
      nombre: item.nombre,
      apellido: item.apellido,
      numeroDocumento,
      sexo: item.sexo,
      fechaNacimiento: item.fechaNacimiento,
      telefono: item.telefono,
      domicilio: item.domicilio,
      hospital: hospital.nombre,
      subtipoProfesional: item.subtipoProfesional,
      numeroMatricula,
      especialidades: item.especialidades,
    };
  });
}

export const USUARIOS_SEED: UsuarioSeed[] = [
  ...USUARIOS_GLOBALES,
  ...HOSPITALES_SEED.flatMap((hospital, indice) =>
    personalDeHospital(hospital, indice),
  ),
];
