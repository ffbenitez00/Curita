import { describe, expect, it } from 'vitest';

import {
  calcularFranjas,
  enumerarFechas,
  esPasado,
  horaDeMinutos,
  instanteGmt3,
  minutosDeHora,
  superaTolerancia,
} from '../src/lib/fecha-hora.js';

describe('instanteGmt3', () => {
  it('convierte una hora local GMT-3 al instante UTC', () => {
    expect(instanteGmt3('2026-03-10', '09:00').toISOString()).toBe(
      '2026-03-10T12:00:00.000Z',
    );
  });

  it('acepta horas con segundos', () => {
    expect(instanteGmt3('2026-03-10', '09:30:00').toISOString()).toBe(
      '2026-03-10T12:30:00.000Z',
    );
  });
});

describe('esPasado', () => {
  it('compara contra el instante GMT-3', () => {
    const ahora = new Date('2026-03-10T12:00:00.000Z');
    expect(esPasado('2026-03-10', '08:59', ahora)).toBe(true);
    expect(esPasado('2026-03-10', '09:00', ahora)).toBe(true);
    expect(esPasado('2026-03-10', '09:01', ahora)).toBe(false);
  });
});

describe('superaTolerancia', () => {
  const ahora = new Date('2026-03-10T12:15:00.000Z'); // 09:15 en GMT-3

  it('permite llegar antes del horario', () => {
    expect(superaTolerancia('2026-03-10', '09:30', 0, ahora)).toBe(false);
  });

  it('respeta la ventana de tolerancia', () => {
    expect(superaTolerancia('2026-03-10', '09:00', 15, ahora)).toBe(false);
    expect(superaTolerancia('2026-03-10', '09:00', 14, ahora)).toBe(true);
  });

  it('sin tolerancia el horario ya paso', () => {
    expect(superaTolerancia('2026-03-10', '09:00', 0, ahora)).toBe(true);
  });

  it('trata una tolerancia negativa como cero', () => {
    expect(superaTolerancia('2026-03-10', '09:00', -10, ahora)).toBe(true);
  });
});

describe('minutosDeHora / horaDeMinutos', () => {
  it('convierte en ambos sentidos', () => {
    expect(minutosDeHora('09:30')).toBe(570);
    expect(minutosDeHora('09:30:00')).toBe(570);
    expect(horaDeMinutos(570)).toBe('09:30');
    expect(horaDeMinutos(0)).toBe('00:00');
    expect(horaDeMinutos(24 * 60)).toBe('00:00');
  });
});

describe('calcularFranjas', () => {
  it('divide una franja en turnos consecutivos de igual duracion', () => {
    expect(
      calcularFranjas({ horaInicio: '09:00', horaFin: '11:00' }, 2),
    ).toEqual([
      { horaInicio: '09:00', horaFin: '10:00' },
      { horaInicio: '10:00', horaFin: '11:00' },
    ]);
  });

  it('devuelve null si la franja no es divisible', () => {
    expect(
      calcularFranjas({ horaInicio: '09:00', horaFin: '10:00' }, 7),
    ).toBeNull();
  });

  it('devuelve null con cantidad invalida o franja vacia', () => {
    expect(
      calcularFranjas({ horaInicio: '09:00', horaFin: '10:00' }, 0),
    ).toBeNull();
    expect(
      calcularFranjas({ horaInicio: '10:00', horaFin: '10:00' }, 1),
    ).toBeNull();
    expect(
      calcularFranjas({ horaInicio: '10:00', horaFin: '09:00' }, 1),
    ).toBeNull();
  });
});

describe('enumerarFechas', () => {
  it('filtra por dia de la semana ISO (1 = lunes)', () => {
    // 2026-03-01 es domingo; el lunes siguiente es el 2.
    expect(enumerarFechas('2026-03-01', '2026-03-07', [1])).toEqual([
      '2026-03-02',
    ]);
  });

  it('incluye todos los dias pedidos en orden', () => {
    expect(enumerarFechas('2026-03-01', '2026-03-07', [1, 5])).toEqual([
      '2026-03-02',
      '2026-03-06',
    ]);
  });

  it('devuelve vacio si ningun dia coincide', () => {
    expect(enumerarFechas('2026-03-02', '2026-03-02', [7])).toEqual([]);
  });

  it('cruza fin de anio', () => {
    expect(enumerarFechas('2025-12-29', '2026-01-04', [1])).toEqual([
      '2025-12-29',
    ]);
  });
});
