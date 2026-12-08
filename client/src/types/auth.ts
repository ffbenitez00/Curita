export type Sexo = 'Masculino' | 'Femenino' | 'Otro';

export type SignUpRequest = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  sexo: Sexo;
  telefono: string;
  domicilio: string;
  email: string;
  password: string;
  passwordConfirmation: string;
};

export type SignUpResponse = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  email: string;
};

export type AvailabilityRequest = {
  numeroDocumento?: string;
  /** Segundo factor del onboarding: verifica la ficha antes de precargarla. */
  fechaNacimiento?: string;
  email?: string;
};

export type DocumentoEstado = 'disponible' | 'registrable' | 'registrado';

/** Datos editables de una ficha de recepción ya verificada por fecha. */
export type PrefillOnboarding = {
  nombre: string;
  apellido: string;
  fechaNacimiento: string | null;
  sexo: Sexo;
  telefono: string | null;
  domicilio: string | null;
  email: string | null;
};

export type AvailabilityResponse = {
  numeroDocumentoDisponible?: boolean;
  emailDisponible?: boolean;
  estadoDocumento?: DocumentoEstado;
  estadoEmail?: DocumentoEstado;
  /** Con la cuenta ya registrada: si además tiene el rol global `PACIENTE`. */
  tieneRolPaciente?: boolean;
  /** `false` si la ficha detectada no tiene fecha para verificar. */
  verificable?: boolean;
  prefill?: PrefillOnboarding;
  prefillMascarado?: { nombre: string; apellido: string };
};

export type PersonalData = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  sexo: Sexo | '';
  telefono: string;
  domicilio: string;
};

export type AccessData = {
  email: string;
  password: string;
  passwordConfirmation: string;
};

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export type SignInRequest = {
  email: string;
  password: string;
};

export type SignInResponse = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};

export type SessionRol = {
  id: string;
  nombre: string;
  idHospital: string | null;
  /** Permisos de `permiso_rol` para este rol (los directos no cuentan). */
  permisos: string[];
};

export type SessionHospital = {
  id: string;
  nombre: string;
  logoUrl: string | null;
  roles: string[];
};

export type SubtipoProfesionalSesion = 'medico' | 'enfermero' | 'farmaceuta';

export type MatriculaSesion = {
  subtipo: SubtipoProfesionalSesion;
  numeroMatricula: string;
};

export type Session = {
  usuario: {
    id: string;
    personaId: string;
    /** El server lo pone en true al crear el usuario y solo `PATCH /auth/password` lo baja. */
    mustChangePassword: boolean;
  };
  persona: {
    id: string;
    nombre: string;
    apellido: string;
    email: string | null;
    numeroDocumento: number | null;
    telefono: string | null;
    fechaNacimiento: string | null;
    sexo: 'Masculino' | 'Femenino' | 'Otro';
    domicilio: string | null;
    /** Presente solo con el rol PACIENTE asignado. */
    obraSocial?: string | null;
    /** Solo matrículas de los subtipos que corresponden a roles asignados. */
    matriculas: MatriculaSesion[];
  };
  roles: SessionRol[];
  hospitales: SessionHospital[];
};

/** Cuerpo de `PATCH /auth/password`. */
export type CambiarPasswordRequest = {
  passwordActual: string;
  passwordNuevo: string;
  passwordConfirmacion: string;
};

/** Cuerpo de `PATCH /auth/perfil`. Solo estos tres campos son editables. */
export type ActualizarPerfilRequest = {
  passwordActual: string;
  email?: string;
  telefono?: string;
  /** Solo con rol PACIENTE; `null` limpia la obra social. */
  obraSocial?: string | null;
};
