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
  email?: string;
};

export type AvailabilityResponse = {
  numeroDocumentoDisponible?: boolean;
  emailDisponible?: boolean;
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
  roles: string[];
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

/** Cuerpo de `PATCH /auth/perfil`. Email y teléfono son opcionales. */
export type ActualizarPerfilRequest = {
  passwordActual: string;
  email?: string;
  telefono?: string;
};
