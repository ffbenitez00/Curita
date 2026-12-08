import { describe, expect, it } from 'vitest';

import { HOSPITALES_SEED } from '../src/db/seed-data.js';
import {
  ACTIVIDAD_PACIENTES_SEED,
  TURNOS_DISPONIBLES_SEED,
} from '../src/db/seeds/actividad.js';
import {
  CONDICIONES_SEED,
  ESPECIALIDADES_SEED,
} from '../src/db/seeds/catalogo.js';
import { FARMACOS_SEED } from '../src/db/seeds/farmacia.js';
import { PACIENTES_SEED } from '../src/db/seeds/pacientes.js';
import { USUARIOS_SEED } from '../src/db/seeds/usuarios.js';
import { ROLES } from '../src/modules/rol/rol.constants.js';

const HOSPITAL_CASTRO = HOSPITALES_SEED[0].nombre;

describe('personal de demostración por hospital', () => {
  it('usa el formato rolNum_hospital@curita.com para el personal', () => {
    const staff = USUARIOS_SEED.filter((usuario) => usuario.hospital !== null);

    for (const usuario of staff) {
      expect(usuario.email).toMatch(
        /^(admin|medico|farmacia|recepcion|enfermero|auditor)\d+_[a-z]+@curita\.com$/,
      );
    }
  });

  it('cubre todos los hospitales con al menos dos médicos, un admin, farmacia y recepción', () => {
    for (const hospital of HOSPITALES_SEED) {
      const staff = USUARIOS_SEED.filter(
        (usuario) => usuario.hospital === hospital.nombre,
      );

      expect(
        staff.filter((usuario) => usuario.rol === ROLES.MEDICO).length,
        `médicos insuficientes en ${hospital.nombre}`,
      ).toBeGreaterThanOrEqual(2);
      expect(
        staff.filter((usuario) => usuario.rol === ROLES.HOSPITAL_ADMIN),
      ).toHaveLength(1);
      expect(
        staff.filter((usuario) => usuario.rol === ROLES.FARMACEUTA),
      ).toHaveLength(1);
      expect(
        staff.filter((usuario) => usuario.rol === ROLES.RECEPCIONISTA),
      ).toHaveLength(1);
    }
  });

  it('asigna al menos una especialidad a cada médico', () => {
    const medicos = USUARIOS_SEED.filter(
      (usuario) => usuario.rol === ROLES.MEDICO,
    );

    expect(medicos.length).toBeGreaterThanOrEqual(2);
    for (const medico of medicos) {
      expect(medico.especialidades?.length ?? 0).toBeGreaterThan(0);
    }
  });
});

describe('ACTIVIDAD_PACIENTES_SEED', () => {
  const pacientes = new Set([
    ...PACIENTES_SEED.map((paciente) => paciente.numeroDocumento),
    // La cuenta global del portal (`paciente@curita.com`) también es un
    // paciente, aunque se siembre desde `USUARIOS_SEED`.
    ...USUARIOS_SEED.filter((usuario) => usuario.rol === ROLES.PACIENTE).map(
      (usuario) => usuario.numeroDocumento,
    ),
  ]);
  const hospitales = new Set(
    HOSPITALES_SEED.map((hospital) => hospital.nombre),
  );
  const medicos = new Map(
    USUARIOS_SEED.filter((usuario) => usuario.rol === ROLES.MEDICO).map(
      (usuario) => [usuario.email, new Set(usuario.especialidades)],
    ),
  );
  const especialidades = new Set(
    ESPECIALIDADES_SEED.map((especialidad) => especialidad.nombre),
  );
  const farmacos = new Set(
    FARMACOS_SEED.map((farmaco) => farmaco.nombreComercial),
  );
  const condiciones = new Set(
    CONDICIONES_SEED.map((condicion) => condicion.nombre),
  );

  it('referencia pacientes, hospitales y médicos sembrados', () => {
    for (const escenario of ACTIVIDAD_PACIENTES_SEED) {
      expect(pacientes.has(escenario.pacienteDocumento)).toBe(true);
      expect(hospitales.has(escenario.hospital)).toBe(true);
      expect(escenario.visitas.length).toBeGreaterThan(0);

      for (const visita of escenario.visitas) {
        expect(medicos.has(visita.medicoEmail)).toBe(true);
        expect(especialidades.has(visita.especialidad)).toBe(true);
        expect(medicos.get(visita.medicoEmail)?.has(visita.especialidad)).toBe(
          true,
        );
        expect(visita.horaFin > visita.horaInicio).toBe(true);
      }
    }
  });

  it('referencia fármacos y condiciones del catálogo', () => {
    for (const escenario of ACTIVIDAD_PACIENTES_SEED) {
      for (const visita of escenario.visitas) {
        for (const receta of visita.recetas) {
          expect(farmacos.has(receta.farmaco)).toBe(true);
        }
        for (const estudio of visita.estudios) {
          expect(estudio.condiciones.length).toBeGreaterThan(0);
          for (const condicion of estudio.condiciones) {
            expect(condiciones.has(condicion)).toBe(true);
          }
        }
      }
    }
  });

  it('da entre uno y dos turnos visitados a cada paciente sembrado', () => {
    const visitasPorPaciente = new Map<number, number>();

    for (const escenario of ACTIVIDAD_PACIENTES_SEED) {
      visitasPorPaciente.set(
        escenario.pacienteDocumento,
        (visitasPorPaciente.get(escenario.pacienteDocumento) ?? 0) +
          escenario.visitas.length,
      );
    }

    for (const documento of pacientes) {
      const visitas = visitasPorPaciente.get(documento) ?? 0;
      expect(visitas, `visitas del DNI ${documento}`).toBeGreaterThanOrEqual(1);
      expect(visitas, `visitas del DNI ${documento}`).toBeLessThanOrEqual(2);
    }

    // Ningún escenario debe quedar fuera del universo de pacientes conocido.
    for (const documento of visitasPorPaciente.keys()) {
      expect(pacientes.has(documento)).toBe(true);
    }
  });

  it('carga diagnóstico y observación en cada visita', () => {
    for (const escenario of ACTIVIDAD_PACIENTES_SEED) {
      for (const visita of escenario.visitas) {
        expect(visita.diagnostico.trim().length).toBeGreaterThan(0);
        expect(visita.observacion.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('deja historial clínico en el Castro para la demo principal', () => {
    const castro = ACTIVIDAD_PACIENTES_SEED.filter(
      (escenario) => escenario.hospital === HOSPITAL_CASTRO,
    );

    expect(castro.length).toBeGreaterThanOrEqual(4);
    expect(
      castro.flatMap((escenario) => escenario.visitas).length,
    ).toBeGreaterThan(castro.length);
  });
});

describe('TURNOS_DISPONIBLES_SEED', () => {
  const hospitales = new Set(
    HOSPITALES_SEED.map((hospital) => hospital.nombre),
  );
  const medicos = new Map(
    USUARIOS_SEED.filter((usuario) => usuario.rol === ROLES.MEDICO).map(
      (usuario) => [usuario.email, new Set(usuario.especialidades)],
    ),
  );
  const especialidades = new Set(
    ESPECIALIDADES_SEED.map((especialidad) => especialidad.nombre),
  );

  it('cubre todos los hospitales con al menos dos especialidades', () => {
    for (const hospital of HOSPITALES_SEED) {
      const turnos = TURNOS_DISPONIBLES_SEED.filter(
        (turno) => turno.hospital === hospital.nombre,
      );
      expect(turnos.length).toBeGreaterThan(0);
      expect(
        new Set(turnos.map((turno) => turno.especialidad)).size,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it('referencia médicos habilitados en la especialidad del turno', () => {
    for (const turno of TURNOS_DISPONIBLES_SEED) {
      expect(hospitales.has(turno.hospital)).toBe(true);
      expect(especialidades.has(turno.especialidad)).toBe(true);
      expect(medicos.get(turno.medicoEmail)?.has(turno.especialidad)).toBe(
        true,
      );
      expect(turno.horaFin > turno.horaInicio).toBe(true);
    }
  });

  it('prioriza medicina general del Castro en las semanas del 7 y 14 de diciembre', () => {
    const castroGeneral = TURNOS_DISPONIBLES_SEED.filter(
      (turno) =>
        turno.hospital === HOSPITAL_CASTRO &&
        turno.especialidad === 'Clinica medica' &&
        turno.estado === 'disponible',
    );

    const primeraSemana = castroGeneral.filter(
      (turno) => turno.fecha >= '2026-12-07' && turno.fecha <= '2026-12-11',
    );
    const segundaSemana = castroGeneral.filter(
      (turno) => turno.fecha >= '2026-12-14' && turno.fecha <= '2026-12-18',
    );

    expect(primeraSemana.length).toBeGreaterThan(0);
    expect(segundaSemana.length).toBeGreaterThan(0);
    expect(castroGeneral.length).toBeGreaterThanOrEqual(40);
  });

  it('incluye una tanda inactiva para probar la publicación', () => {
    expect(
      TURNOS_DISPONIBLES_SEED.some((turno) => turno.estado === 'inactivo'),
    ).toBe(true);
  });
});
