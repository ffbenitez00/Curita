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
