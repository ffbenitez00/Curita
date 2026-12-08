import { describe, expect, it } from 'vitest';

import { CONDICIONES_SEED } from '../src/db/seeds/catalogo.js';
import {
  EXCIPIENTES_SEED,
  FARMACOS_SEED,
  PRINCIPIOS_ACTIVOS_SEED,
} from '../src/db/seeds/farmacia.js';

describe('PRINCIPIOS_ACTIVOS_SEED', () => {
  it('amplia el catalogo con los principios planificados', () => {
    const nombres = PRINCIPIOS_ACTIVOS_SEED.map((pa) => pa.nombreGenerico);
    expect(nombres).toEqual(
      expect.arrayContaining([
        'Dipirona',
        'Omeprazol',
        'Losartan',
        'Metformina',
        'Salbutamol',
        'Acido acetilsalicilico',
        'Amoxicilina + Acido clavulanico',
      ]),
    );
  });

  it('usa nombres genéricos únicos y dentro del límite del esquema', () => {
    const nombres = PRINCIPIOS_ACTIVOS_SEED.map((pa) => pa.nombreGenerico);
    expect(new Set(nombres).size).toBe(nombres.length);
    for (const pa of PRINCIPIOS_ACTIVOS_SEED) {
      expect(pa.nombreGenerico.length).toBeLessThanOrEqual(100);
      expect(pa.nombreQuimico.length).toBeLessThanOrEqual(100);
      expect(pa.codigoAtc.length).toBeLessThanOrEqual(20);
    }
  });
});

describe('EXCIPIENTES_SEED', () => {
  it('incluye los excipientes del plan', () => {
    const nombres = EXCIPIENTES_SEED.map((e) => e.nombreGenerico);
    expect(nombres).toEqual(
      expect.arrayContaining([
        'Celulosa microcristalina',
        'Croscarmelosa sodica',
        'Dioxido de titanio',
        'Talco',
        'Povidona',
      ]),
    );
  });

  it('usa nombres genéricos únicos y dentro del límite del esquema', () => {
    const nombres = EXCIPIENTES_SEED.map((e) => e.nombreGenerico);
    expect(new Set(nombres).size).toBe(nombres.length);
    for (const e of EXCIPIENTES_SEED) {
      expect(e.nombreGenerico.length).toBeLessThanOrEqual(100);
      expect(e.nombreQuimico.length).toBeLessThanOrEqual(100);
    }
  });
});

describe('FARMACOS_SEED (consistencia de las contraindicaciones)', () => {
  it('todo `contraindicadoEn` existe en `CONDICIONES_SEED`', () => {
    const condiciones = new Set(CONDICIONES_SEED.map((c) => c.nombre));
    for (const farmaco of FARMACOS_SEED) {
      for (const nombre of farmaco.contraindicadoEn) {
        expect(
          condiciones.has(nombre),
          `${farmaco.nombreComercial} contraindicado en "${nombre}" sin condicion sembrada`,
        ).toBe(true);
      }
    }
  });

  it('todo `contraindicadoCon` referencia otro fármaco del propio seed (nunca a sí mismo)', () => {
    const nombres = new Set(FARMACOS_SEED.map((f) => f.nombreComercial));
    const pares = new Set<string>();
    for (const farmaco of FARMACOS_SEED) {
      for (const nombre of farmaco.contraindicadoCon) {
        expect(
          nombres.has(nombre),
          `${farmaco.nombreComercial} contraindicado con "${nombre}" sin farmaco sembrado`,
        ).toBe(true);
        expect(nombre).not.toBe(farmaco.nombreComercial);

        const par = `${farmaco.nombreComercial}->${nombre}`;
        expect(pares.has(par), `par duplicado: ${par}`).toBe(false);
        pares.add(par);
      }
    }
  });

  it('todo `principioActivo` referenciado existe en `PRINCIPIOS_ACTIVOS_SEED`', () => {
    const pa = new Set(PRINCIPIOS_ACTIVOS_SEED.map((p) => p.nombreGenerico));
    for (const farmaco of FARMACOS_SEED) {
      expect(
        pa.has(farmaco.principioActivo),
        `${farmaco.nombreComercial} referencia el PA "${farmaco.principioActivo}" sin sembrar`,
      ).toBe(true);
    }
  });

  it('todo excipiente referenciado existe en `EXCIPIENTES_SEED`', () => {
    const ex = new Set(EXCIPIENTES_SEED.map((e) => e.nombreGenerico));
    for (const farmaco of FARMACOS_SEED) {
      for (const [nombre] of farmaco.excipientes) {
        expect(
          ex.has(nombre),
          `${farmaco.nombreComercial} referencia el excipiente "${nombre}" sin sembrar`,
        ).toBe(true);
      }
    }
  });

  it('usa nombres comerciales únicos y respeta los límites del esquema', () => {
    const nombres = FARMACOS_SEED.map((f) => f.nombreComercial);
    expect(new Set(nombres).size).toBe(nombres.length);
    for (const farmaco of FARMACOS_SEED) {
      expect(farmaco.presentacion.length).toBeLessThanOrEqual(100);
      expect(farmaco.unidad.length).toBeLessThanOrEqual(20);
    }
  });

  it('asigna un GTIN de 14 dígitos único a cada fármaco', () => {
    const gtines = FARMACOS_SEED.map((f) => f.gtin);
    expect(new Set(gtines).size).toBe(gtines.length);
    for (const gtin of gtines) {
      expect(gtin).toMatch(/^\d{14}$/);
    }
  });
});
