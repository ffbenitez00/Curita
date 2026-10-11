import { describe, expect, it } from 'vitest';

import { HOSPITALES_SEED } from '../src/db/seed-data.js';
import {
  FARMACOS_SEED,
  LOTES_SEED,
  type LoteSeed,
} from '../src/db/seeds/farmacia.js';
import { PACIENTES_SEED } from '../src/db/seeds/pacientes.js';
import { RECETAS_SEED } from '../src/db/seeds/recetas.js';
import { USUARIOS_SEED } from '../src/db/seeds/usuarios.js';

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const nombresHospital = new Set(HOSPITALES_SEED.map((h) => h.nombre));
const nombresFarmaco = new Set(FARMACOS_SEED.map((f) => f.nombreComercial));
const documentosPaciente = new Set(
  PACIENTES_SEED.map((p) => p.numeroDocumento),
);
const emailsUsuario = new Set(USUARIOS_SEED.map((u) => u.email.toLowerCase()));

const lotesPorId = new Map<string, LoteSeed>(LOTES_SEED.map((l) => [l.id, l]));

/** Retiros por lote: los iniciales y los de cada receta. */
function retirosPorLote(): Map<string, number> {
  const total = new Map<string, number>();

  const sumar = (idLote: string, cantidad: number) => {
    total.set(idLote, (total.get(idLote) ?? 0) + cantidad);
  };

  for (const lote of LOTES_SEED) {
    if (lote.retiroInicial) {
      sumar(lote.id, lote.retiroInicial.cantidad);
    }
  }
  for (const receta of RECETAS_SEED) {
    for (const retiro of receta.retiros) {
      sumar(retiro.idLote, retiro.cantidad);
    }
  }

  return total;
}

describe('LOTES_SEED', () => {
  it('usa UUID válidos y únicos', () => {
    const ids = LOTES_SEED.flatMap((lote) => [
      lote.id,
      ...(lote.retiroInicial ? [lote.retiroInicial.id] : []),
    ]);

    for (const id of ids) {
      expect(id).toMatch(UUID);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('referencia hospitales y fármacos sembrados', () => {
    for (const lote of LOTES_SEED) {
      expect(
        nombresHospital.has(lote.hospital),
        `lote ${lote.id} en hospital "${lote.hospital}" sin sembrar`,
      ).toBe(true);
      expect(
        nombresFarmaco.has(lote.farmaco),
        `lote ${lote.id} del fármaco "${lote.farmaco}" sin sembrar`,
      ).toBe(true);
    }
  });

  it('deja stock en todos los hospitales y cubre vencido y consumido', () => {
    const hospitalesConStock = new Set(LOTES_SEED.map((l) => l.hospital));
    expect(hospitalesConStock.size).toBe(HOSPITALES_SEED.length);

    expect(LOTES_SEED.some((l) => l.estado === 'vencido')).toBe(true);
    expect(LOTES_SEED.some((l) => l.estado === 'consumido')).toBe(true);
  });

  it('respeta cantidades coherentes y fechas ISO dentro de los enums', () => {
    for (const lote of LOTES_SEED) {
      expect(Number.isInteger(lote.cantidad)).toBe(true);
      expect(lote.cantidad).toBeGreaterThan(0);

      for (const fecha of [lote.fechaFabricacion, lote.fechaVencimiento]) {
        if (fecha !== null) {
          expect(fecha).toMatch(ISO);
        }
      }

      expect(['disponible', 'vencido', 'consumido']).toContain(lote.estado);
    }
  });

  it('explica el stock con los retiros: disponible = cantidad - retiros, nunca negativo', () => {
    const retiros = retirosPorLote();

    for (const lote of LOTES_SEED) {
      const retirado = retiros.get(lote.id) ?? 0;
      const disponible = lote.cantidad - retirado;

      expect(
        disponible,
        `el lote ${lote.id} retira ${retirado} de ${lote.cantidad}`,
      ).toBeGreaterThanOrEqual(0);

      if (lote.estado === 'consumido') {
        expect(disponible, `el lote ${lote.id} consumido no está en cero`).toBe(
          0,
        );
      }
    }
  });

  it('el lote vencido conserva su vencimiento en el pasado', () => {
    const vencidos = LOTES_SEED.filter((l) => l.estado === 'vencido');
    expect(vencidos.length).toBeGreaterThan(0);
    for (const lote of vencidos) {
      expect(lote.fechaVencimiento).not.toBeNull();
    }

    // Los vencidos son anteriores a cualquier lote activo con vencimiento.
    const activos = LOTES_SEED.filter(
      (l) => l.estado !== 'vencido' && l.fechaVencimiento !== null,
    ).map((l) => l.fechaVencimiento!);
    for (const lote of vencidos) {
      for (const activa of activos) {
        expect(lote.fechaVencimiento! < activa).toBe(true);
      }
    }
  });
});

describe('RECETAS_SEED', () => {
  it('usa UUID válidos y únicos entre recetas y retiros', () => {
    const ids = RECETAS_SEED.flatMap((receta) => [
      receta.id,
      ...receta.retiros.map((r) => r.id),
    ]);

    for (const id of ids) {
      expect(id).toMatch(UUID);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('referencia hospital, fármaco, paciente y médico sembrados', () => {
    for (const receta of RECETAS_SEED) {
      expect(nombresHospital.has(receta.hospital)).toBe(true);
      expect(nombresFarmaco.has(receta.farmaco)).toBe(true);
      expect(documentosPaciente.has(receta.pacienteDocumento)).toBe(true);
      expect(emailsUsuario.has(receta.medicoEmail.toLowerCase())).toBe(true);

      if (receta.unidades !== null) {
        expect(receta.unidades).toBeGreaterThan(0);
      }
      if (receta.fechaVencimiento !== null) {
        expect(receta.fechaVencimiento).toMatch(ISO);
      }
      expect(['disponible', 'vencida']).toContain(receta.estado);
    }
  });

  it('cada retiro apunta a un lote sembrado del mismo hospital y fármaco', () => {
    for (const receta of RECETAS_SEED) {
      for (const retiro of receta.retiros) {
        const lote = lotesPorId.get(retiro.idLote);
        expect(
          lote,
          `la receta ${receta.id} retira del lote ${retiro.idLote} sin sembrar`,
        ).toBeDefined();
        expect(lote!.hospital).toBe(receta.hospital);
        expect(lote!.farmaco).toBe(receta.farmaco);
        expect(retiro.cantidad).toBeGreaterThan(0);
        expect(retiro.fechaRetiro).toMatch(ISO);
      }
    }
  });

  it('cubre una disponible entera, una con retiro parcial y una vencida', () => {
    const disponiblesSinRetiro = RECETAS_SEED.filter(
      (r) => r.estado === 'disponible' && r.retiros.length === 0,
    );
    expect(disponiblesSinRetiro.length).toBeGreaterThan(0);
    for (const receta of disponiblesSinRetiro) {
      expect(receta.unidades).not.toBeNull();
      expect(receta.unidades!).toBeGreaterThan(0);
    }

    const parciales = RECETAS_SEED.filter(
      (r) => r.estado === 'disponible' && r.retiros.length > 0,
    );
    expect(parciales.length).toBeGreaterThan(0);
    for (const receta of parciales) {
      const retirado = receta.retiros.reduce((t, r) => t + r.cantidad, 0);
      expect(receta.unidades).not.toBeNull();
      // Retiro parcial: todavía quedan unidades pendientes.
      expect(retirado).toBeLessThan(receta.unidades!);
    }

    const vencidas = RECETAS_SEED.filter((r) => r.estado === 'vencida');
    expect(vencidas.length).toBeGreaterThan(0);
    for (const receta of vencidas) {
      expect(receta.fechaVencimiento).not.toBeNull();
      // Anterior a cualquier receta disponible con fecha.
      for (const otra of RECETAS_SEED) {
        if (otra.estado !== 'vencida' && otra.fechaVencimiento !== null) {
          expect(receta.fechaVencimiento! < otra.fechaVencimiento).toBe(true);
        }
      }
    }
  });

  it('el retiro de una receta disponible no agota sus unidades', () => {
    const retiros = retirosPorLote();

    for (const receta of RECETAS_SEED) {
      const retirado = receta.retiros.reduce((t, r) => t + r.cantidad, 0);
      if (receta.estado === 'disponible') {
        const pendientes =
          receta.unidades === null ? null : receta.unidades - retirado;
        if (pendientes !== null) {
          expect(pendientes).toBeGreaterThan(0);
        }
      }

      // El total retirado de cada lote sigue siendo coherente.
      for (const retiro of receta.retiros) {
        const lote = lotesPorId.get(retiro.idLote)!;
        const totalLote = retiros.get(lote.id) ?? 0;
        expect(totalLote).toBeLessThanOrEqual(lote.cantidad);
      }
    }
  });
});
