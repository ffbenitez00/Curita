import { describe, expect, it } from 'vitest';

import { HOSPITALES_SEED } from '../src/db/seed-data.js';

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

  it('usa CUIT con formato XX-XXXXXXXX-X dentro de varchar(13)', () => {
    for (const { cuit } of HOSPITALES_SEED) {
      expect(cuit).toMatch(/^\d{2}-\d{8}-\d$/);
      expect(cuit.length).toBeLessThanOrEqual(13);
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
