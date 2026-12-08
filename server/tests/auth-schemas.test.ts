import { describe, expect, it } from 'vitest';

import {
  actualizarPerfilSchema,
  signUpSchema,
} from '../src/modules/auth/auth.schemas.js';

const validInput = {
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: '30123456',
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino',
  telefono: '+54 11 5555 1234',
  domicilio: 'Av. Siempre Viva 742',
  email: 'Ana@Example.com',
  password: 'secreto123',
  passwordConfirmation: 'secreto123',
};

function mensajeDeError(input: unknown, field: string): string | undefined {
  const result = signUpSchema.safeParse(input);
  if (result.success) {
    return undefined;
  }
  return result.error.issues.find((issue) => issue.path.join('.') === field)
    ?.message;
}

describe('signUpSchema', () => {
  it('acepta datos válidos y normaliza el correo y el documento', () => {
    const result = signUpSchema.safeParse(validInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('ana@example.com');
      expect(result.data.numeroDocumento).toBe(30123456);
    }
  });

  it('rechaza contraseñas que no coinciden', () => {
    expect(
      mensajeDeError(
        { ...validInput, passwordConfirmation: 'otra-clave' },
        'passwordConfirmation',
      ),
    ).toBe('Las contraseñas no coinciden.');
  });

  it('rechaza un correo inválido', () => {
    expect(
      mensajeDeError({ ...validInput, email: 'no-es-email' }, 'email'),
    ).toBe('Ingresá un correo válido.');
  });

  it('rechaza un documento con caracteres no numéricos', () => {
    expect(
      mensajeDeError(
        { ...validInput, numeroDocumento: '30A12' },
        'numeroDocumento',
      ),
    ).toBe('El número de documento debe contener solo dígitos.');
  });

  it('rechaza un documento fuera del rango seguro', () => {
    expect(
      mensajeDeError(
        { ...validInput, numeroDocumento: '99999999999999999999' },
        'numeroDocumento',
      ),
    ).toBe('El número de documento no es válido.');
  });

  it('rechaza una fecha futura', () => {
    expect(
      mensajeDeError(
        { ...validInput, fechaNacimiento: '2999-01-01' },
        'fechaNacimiento',
      ),
    ).toBe('Ingresá una fecha válida (no puede ser futura).');
  });

  it('rechaza una fecha inexistente', () => {
    expect(
      mensajeDeError(
        { ...validInput, fechaNacimiento: '2023-02-30' },
        'fechaNacimiento',
      ),
    ).toBe('Ingresá una fecha válida (no puede ser futura).');
  });

  it('rechaza una contraseña corta', () => {
    expect(
      mensajeDeError(
        { ...validInput, password: '1234567', passwordConfirmation: '1234567' },
        'password',
      ),
    ).toBe('La contraseña debe tener al menos 8 caracteres.');
  });

  it('rechaza un nombre con números', () => {
    expect(mensajeDeError({ ...validInput, nombre: 'Ana2' }, 'nombre')).toBe(
      'El nombre solo puede contener letras y espacios.',
    );
  });

  it('acepta nombres con acentos y espacios', () => {
    const result = signUpSchema.safeParse({
      ...validInput,
      nombre: 'María José',
    });
    expect(result.success).toBe(true);
  });

  it('rechaza un apellido con apóstrofe', () => {
    expect(
      mensajeDeError({ ...validInput, apellido: "O'Brien" }, 'apellido'),
    ).toBe('El apellido solo puede contener letras y espacios.');
  });

  it('normaliza mayúsculas y espacios del correo', () => {
    const result = signUpSchema.safeParse({
      ...validInput,
      email: '  Ana@Example.com  ',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('ana@example.com');
    }
  });

  it('rechaza una contraseña demasiado larga', () => {
    const larga = 'a'.repeat(129);
    expect(
      mensajeDeError(
        { ...validInput, password: larga, passwordConfirmation: larga },
        'password',
      ),
    ).toBe('La contraseña no puede superar los 128 caracteres.');
  });

  it('rechaza un nombre ausente con mensaje en español', () => {
    expect(mensajeDeError({ ...validInput, nombre: undefined }, 'nombre')).toBe(
      'Ingresá tu nombre.',
    );
  });

  it('rechaza una confirmación de contraseña ausente con mensaje en español', () => {
    expect(
      mensajeDeError(
        { ...validInput, passwordConfirmation: undefined },
        'passwordConfirmation',
      ),
    ).toBe('Confirmá tu contraseña.');
  });
});

describe('actualizarPerfilSchema', () => {
  it('acepta email, teléfono y obra social, y descarta campos de identidad', () => {
    const result = actualizarPerfilSchema.safeParse({
      passwordActual: 'secreto123',
      email: 'ana@example.com',
      telefono: '299 123 4567',
      obraSocial: '  OSDE  ',
      nombre: 'Otro nombre',
      apellido: 'Otro apellido',
      numeroDocumento: 99999999,
      numeroMatricula: 'MAT-999',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        passwordActual: 'secreto123',
        email: 'ana@example.com',
        telefono: '299 123 4567',
        obraSocial: 'OSDE',
      });
    }
  });
});
