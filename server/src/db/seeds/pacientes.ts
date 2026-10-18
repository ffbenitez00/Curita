/**
 * Pacientes de demostracion para la vista Pacientes del dashboard.
 *
 * La mayoria son pacientes sin cuenta de usuario: solo persona + paciente. La
 * excepcion son los que declaran `conUsuario`, que tambien reciben un `usuario`
 * con rol `PACIENTE` para poder entrar al port. Son datos de negocio para que el
 * listado no arranque vacio, y el seed es idempotente por `numero_documento`
 * (constraint UNIQUE de `persona`).
 */

type PacienteSeedBase = {
  nombre: string;
  apellido: string;
  /** Clave natural del seed: contra este campo se hace idempotente. */
  numeroDocumento: number;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  /** Fecha ISO (`YYYY-MM-DD`) porque `persona.fecha_nacimiento` es un `date`. */
  fechaNacimiento: string;
  telefono?: string;
  /** `persona.email` tiene un indice unico por `lower(email)`. */
  email?: string | null;
  domicilio?: string;
  obraSocial?: string;
};

/** Paciente de demostracion sin cuenta de portal: solo persona + paciente. */
export type PacienteSinUsuarioSeed = PacienteSeedBase & { conUsuario?: false };

/**
 * Paciente de demostracion con cuenta de portal (rol `PACIENTE`). Comparte la
 * password de los demas usuarios de demostracion y usa el email como clave
 * natural, por eso el email es obligatorio.
 */
export type PacienteConUsuarioSeed = PacienteSeedBase & {
  conUsuario: true;
  email: string;
};

export type PacienteSeed = PacienteSinUsuarioSeed | PacienteConUsuarioSeed;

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
  {
    nombre: 'Camila',
    apellido: 'Aguirre',
    numeroDocumento: 29000005,
    sexo: 'Femenino',
    fechaNacimiento: '1989-03-17',
    telefono: '+54 299 155-7105',
    domicilio: 'Av. del Trabajador 640',
    obraSocial: 'OSDE',
  },
  {
    nombre: 'Tomás',
    apellido: 'Bustos',
    numeroDocumento: 32000006,
    sexo: 'Masculino',
    fechaNacimiento: '1996-08-09',
    telefono: '+54 299 155-7106',
    domicilio: 'Sargento Cabral 1180',
    obraSocial: 'PAMI',
  },
  {
    nombre: 'Rocío',
    apellido: 'Medina',
    numeroDocumento: 27000007,
    sexo: 'Femenino',
    fechaNacimiento: '1975-11-30',
    telefono: '+54 299 155-7107',
    domicilio: 'Chubut 220',
    obraSocial: 'IOMA',
  },
  {
    nombre: 'Rodrigo',
    apellido: 'Álvarez',
    numeroDocumento: 26000008,
    sexo: 'Masculino',
    fechaNacimiento: '1982-04-25',
    telefono: '+54 299 155-7108',
    email: 'rodrigo.alvarez@example.com',
    conUsuario: true,
    domicilio: 'Av. Olsacher 1500',
    obraSocial: 'OSDE',
  },
  {
    nombre: 'Florencia',
    apellido: 'Bermúdez',
    numeroDocumento: 24500009,
    sexo: 'Femenino',
    fechaNacimiento: '1994-07-12',
    telefono: '+54 299 155-7109',
    domicilio: 'Mitre 460',
    obraSocial: 'PAMI',
  },
  {
    nombre: 'Ignacio',
    apellido: 'Cardozo',
    numeroDocumento: 33000010,
    sexo: 'Masculino',
    fechaNacimiento: '1971-01-08',
    telefono: '+54 299 155-7110',
    email: 'ignacio.cardozo@example.com',
    domicilio: 'Bv. Olascoaga 780',
    obraSocial: 'IOMA',
  },
  {
    nombre: 'Julieta',
    apellido: 'Herrera',
    numeroDocumento: 29800011,
    sexo: 'Femenino',
    fechaNacimiento: '1988-06-30',
    telefono: '+54 299 155-7111',
    domicilio: 'Venezuela 210',
    obraSocial: 'OSEP',
  },
  {
    nombre: 'Facundo',
    apellido: 'Molina',
    numeroDocumento: 31500012,
    sexo: 'Masculino',
    fechaNacimiento: '1999-12-05',
    telefono: '+54 299 155-7112',
    email: 'facundo.molina@example.com',
    conUsuario: true,
    domicilio: 'Av. del Trabajador 980',
    obraSocial: 'Swiss Medical',
  },
  {
    nombre: 'Agustina',
    apellido: 'Leiva',
    numeroDocumento: 23200013,
    sexo: 'Femenino',
    fechaNacimiento: '1979-09-21',
    telefono: '+54 299 155-7113',
    domicilio: 'Rivadavia 1120',
    obraSocial: 'Galeno',
  },
  {
    nombre: 'Sebastián',
    apellido: 'Pedraza',
    numeroDocumento: 28400014,
    sexo: 'Masculino',
    fechaNacimiento: '1990-02-14',
    telefono: '+54 299 155-7114',
    email: 'sebastian.pedraza@example.com',
    conUsuario: true,
    domicilio: 'Sarmiento 640',
    obraSocial: 'Particular',
  },
  {
    nombre: 'Micaela',
    apellido: 'Bustamante',
    numeroDocumento: 26700015,
    sexo: 'Femenino',
    fechaNacimiento: '2001-05-19',
    telefono: '+54 299 155-7115',
    domicilio: 'Belgrano 315',
    obraSocial: 'PAMI',
  },
  {
    nombre: 'Lautaro',
    apellido: 'Cabrera',
    numeroDocumento: 32600016,
    sexo: 'Masculino',
    fechaNacimiento: '1968-10-11',
    telefono: '+54 299 155-7116',
    email: 'lautaro.cabrera@example.com',
    domicilio: 'Av. San Juan 1470',
    obraSocial: 'OSDE',
  },
  {
    nombre: 'Bianca',
    apellido: 'Roldán',
    numeroDocumento: 25900017,
    sexo: 'Femenino',
    fechaNacimiento: '1986-03-27',
    telefono: '+54 299 155-7117',
    domicilio: 'Misiones 890',
    obraSocial: 'Medicus',
  },
  {
    nombre: 'Ezequiel',
    apellido: 'Núñez',
    numeroDocumento: 30200018,
    sexo: 'Masculino',
    fechaNacimiento: '1993-08-16',
    telefono: '+54 299 155-7118',
    email: 'ezequiel.nunez@example.com',
    conUsuario: true,
    domicilio: 'Bv. Perón 2050',
    obraSocial: 'IOMA',
  },
  {
    nombre: 'Verónica',
    apellido: 'Ledesma',
    numeroDocumento: 23800019,
    sexo: 'Femenino',
    fechaNacimiento: '1976-11-23',
    telefono: '+54 299 155-7119',
    domicilio: 'Av. Mosconi 450',
    obraSocial: 'OSEP',
  },
  {
    nombre: 'Matías',
    apellido: 'Villalba',
    numeroDocumento: 27500020,
    sexo: 'Masculino',
    fechaNacimiento: '1997-04-02',
    telefono: '+54 299 155-7120',
    email: 'matias.villalba@example.com',
    conUsuario: true,
    domicilio: 'Alderete 720',
    obraSocial: 'Particular',
  },
];
