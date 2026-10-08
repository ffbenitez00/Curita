import { describe, expect, it } from 'vitest';

import { HOSPITALES_SEED } from '../src/db/seed-data.js';
import { cuitValido } from '../src/lib/cuit.js';
import { PACIENTES_SEED } from '../src/db/seeds/pacientes.js';
import {
  PASSWORD_SEED,
  SUBTIPOS_PROFESIONALES_SEED,
  USUARIOS_SEED,
} from '../src/db/seeds/usuarios.js';
import { ROLES, type RolNombre } from '../src/modules/rol/rol.constants.js';

describe('HOSPITALES_SEED', () => {
  it('contiene hospitales', () => {
    expect(HOSPITALES_SEED.length).toBeGreaterThan(0);
  });

  it('usa nombres y CUIT únicos y no vacíos', () => {
    const nombres = HOSPITALES_SEED.map((h) => h.nombre);
    const cuits = HOSPITALES_SEED.map((h) => h.cuit);

    expect(nombres.every((nombre) => nombre.trim().length > 0)).toBe(true);
    expect(cuits.every((cuit) => cuit.trim().length > 0)).toBe(true);
    expect(new Set(nombres).size).toBe(nombres.length);
    expect(new Set(cuits).size).toBe(cuits.length);
  });

  it('usa CUIT de 11 dígitos, sin guiones y con dígito verificador válido', () => {
    for (const { cuit } of HOSPITALES_SEED) {
      expect(cuit).toMatch(/^\d{11}$/);
      expect(cuit.length).toBeLessThanOrEqual(13);
      expect(cuitValido(cuit)).toBe(true);
    }
  });

  it('todos los hospitales están en la ciudad de Neuquén', () => {
    for (const { ciudad, provincia } of HOSPITALES_SEED) {
      expect(ciudad).toBe('Neuquén');
      expect(provincia).toBe('Neuquén');
    }
  });

  it('respeta los límites de longitud del esquema', () => {
    for (const h of HOSPITALES_SEED) {
      expect(h.nombre.length).toBeLessThanOrEqual(100);
      expect(h.telefono.length).toBeLessThanOrEqual(20);
      expect(h.email.length).toBeLessThanOrEqual(255);
      expect(h.direccion.length).toBeLessThanOrEqual(255);
      expect(h.ciudad.length).toBeLessThanOrEqual(100);
      expect(h.provincia.length).toBeLessThanOrEqual(100);
      expect(h.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    }
  });
});

/**
 * Roles que solo pueden operar dentro de un hospital, y los que son globales.
 * El seed reparte las ocho cuentas entre estos dos grupos para que cada vista
 * se pueda recorrer sin dar de alta nada a mano.
 */
const ROLES_CON_HOSPITAL: RolNombre[] = [
  ROLES.HOSPITAL_ADMIN,
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.FARMACEUTA,
  ROLES.RECEPCIONISTA,
];

const ROLES_GLOBALES: RolNombre[] = [
  ROLES.SUPER_ADMIN,
  ROLES.AUDITOR,
  ROLES.PACIENTE,
];

const SUBTIPO_POR_ROL: Record<string, string | undefined> = {
  [ROLES.MEDICO]: 'medico',
  [ROLES.ENFERMERO]: 'enfermero',
  [ROLES.FARMACEUTA]: 'farmaceuta',
};

describe('USUARIOS_SEED', () => {
  it('tiene exactamente un usuario por rol', () => {
    const roles = USUARIOS_SEED.map((u) => u.rol);

    expect([...roles].sort()).toEqual([...Object.values(ROLES)].sort());
  });

  it('usa emails únicos, en minúsculas y válidos como clave natural', () => {
    const emails = USUARIOS_SEED.map((u) => u.email);

    expect(new Set(emails).size).toBe(emails.length);
    for (const email of emails) {
      // El índice único de `persona` es sobre `lower(email)`: dos variantes de
      // mayúsculas romperían el seed en la segunda corrida.
      expect(email).toBe(email.toLowerCase());
      expect(email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
      expect(email.length).toBeLessThanOrEqual(255);
    }
  });

  it('usa números de documento únicos que no chocan con los de la app', () => {
    const documentos = USUARIOS_SEED.map((u) => u.numeroDocumento);

    expect(new Set(documentos).size).toBe(documentos.length);
    for (const documento of documentos) {
      expect(Number.isInteger(documento)).toBe(true);
      expect(documento).toBeGreaterThan(0);
    }

    // Las altas manuales usan el bloque 1xxxxxxx y 3xxxxxxx, así que el seed se
    // reserva el 9xxxxxxx. La excepción es el super admin: su documento no lo
    // elige el seed, declara el que ya tiene la persona que se registró.
    for (const usuario of USUARIOS_SEED) {
      if (usuario.rol === ROLES.SUPER_ADMIN) {
        continue;
      }
      expect(usuario.numeroDocumento).toBeGreaterThan(89999999);
      expect(usuario.numeroDocumento).toBeLessThan(90001000);
    }
  });

  it('da subtipo profesional y matrícula solo a los roles profesionales', () => {
    const matriculas = USUARIOS_SEED.map((u) => u.numeroMatricula).filter(
      (m): m is string => m !== undefined,
    );

    for (const usuario of USUARIOS_SEED) {
      const esperado = SUBTIPO_POR_ROL[usuario.rol];

      if (esperado === undefined) {
        expect(usuario.subtipoProfesional).toBeUndefined();
        expect(usuario.numeroMatricula).toBeUndefined();
      } else {
        expect(usuario.subtipoProfesional).toBe(esperado);
        expect(usuario.numeroMatricula).toBeTruthy();
        // `numero_matricula` tiene único parcial entre activos.
        expect(usuario.numeroMatricula!.length).toBeLessThanOrEqual(20);
      }
    }

    expect(new Set(matriculas).size).toBe(matriculas.length);
    expect(matriculas).toHaveLength(3);
  });

  it('ubica a los roles de hospital en un hospital sembrado y deja globales al resto', () => {
    const nombresHospital = new Set(HOSPITALES_SEED.map((h) => h.nombre));

    for (const usuario of USUARIOS_SEED) {
      if (ROLES_CON_HOSPITAL.includes(usuario.rol)) {
        expect(usuario.hospital).toBeTruthy();
      } else {
        expect(ROLES_GLOBALES).toContain(usuario.rol);
        expect(usuario.hospital).toBeNull();
      }

      if (usuario.hospital !== null) {
        expect(nombresHospital.has(usuario.hospital)).toBe(true);
      }
    }
  });

  it('respeta los límites de longitud y los enums de `persona`', () => {
    for (const usuario of USUARIOS_SEED) {
      expect(usuario.nombre.length).toBeLessThanOrEqual(100);
      expect(usuario.apellido.length).toBeLessThanOrEqual(100);
      expect(usuario.telefono.length).toBeLessThanOrEqual(20);
      expect(usuario.domicilio.length).toBeLessThanOrEqual(255);
      expect(['Masculino', 'Femenino', 'Otro']).toContain(usuario.sexo);
      expect(usuario.fechaNacimiento).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('usa subtipos profesionales sin dejar ninguno sin cubrir', () => {
    const usados = USUARIOS_SEED.map((u) => u.subtipoProfesional).filter(
      (s): s is NonNullable<typeof s> => s !== undefined,
    );

    expect(new Set(usados)).toEqual(new Set(SUBTIPOS_PROFESIONALES_SEED));
  });

  it('cumple la política de contraseña más estricta del código', () => {
    // El registro exige 8..128 caracteres; el alta de usuarios solo 6. Si la
    // password del seed no cumple la de registro, no sirve para probar el alta.
    expect(PASSWORD_SEED.length).toBeGreaterThanOrEqual(8);
    expect(PASSWORD_SEED.length).toBeLessThanOrEqual(128);
  });
});

describe('PACIENTES_SEED', () => {
  it('trae varios pacientes para que la vista no arranque vacía', () => {
    expect(PACIENTES_SEED.length).toBeGreaterThanOrEqual(4);
  });

  it('usa documentos únicos que no chocan con los usuarios sembrados', () => {
    const documentosUsuarios = new Set(
      USUARIOS_SEED.map((u) => u.numeroDocumento),
    );
    const documentosPacientes = PACIENTES_SEED.map((p) => p.numeroDocumento);

    expect(new Set(documentosPacientes).size).toBe(documentosPacientes.length);
    for (const documento of documentosPacientes) {
      expect(Number.isInteger(documento)).toBe(true);
      expect(documento).toBeGreaterThan(0);
      expect(documentosUsuarios.has(documento)).toBe(false);
    }
  });

  it('respeta los límites de longitud y los enums de `persona`', () => {
    for (const paciente of PACIENTES_SEED) {
      expect(paciente.nombre.length).toBeLessThanOrEqual(100);
      expect(paciente.apellido.length).toBeLessThanOrEqual(100);
      expect(['Masculino', 'Femenino', 'Otro']).toContain(paciente.sexo);
      expect(paciente.fechaNacimiento).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (paciente.telefono) {
        expect(paciente.telefono.length).toBeLessThanOrEqual(20);
      }
      if (paciente.domicilio) {
        expect(paciente.domicilio.length).toBeLessThanOrEqual(255);
      }
      if (paciente.email) {
        expect(paciente.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
        expect(paciente.email.length).toBeLessThanOrEqual(255);
      }
      if (paciente.obraSocial) {
        // `paciente.obra_social` es varchar(100).
        expect(paciente.obraSocial.length).toBeLessThanOrEqual(100);
      }
    }
  });
});
