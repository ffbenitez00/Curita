import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { AppError } from '../src/lib/http-error.js';
import { createIaService } from '../src/modules/ia/ia.service.js';
import { createPoliticaLimites } from '../src/modules/ia/politicas/limites.js';
import type { ProveedorIA } from '../src/modules/ia/proveedor.js';

function proveedorFake(overrides: Partial<ProveedorIA> = {}): ProveedorIA {
  return {
    nombre: 'fake',
    configurado: true,
    soporta: () => true,
    modeloDe: (tarea) => `modelo-${tarea}`,
    generarTexto: vi.fn().mockResolvedValue({
      valor: 'hola',
      modelo: 'modelo-asistente',
      uso: { tokensEntrada: 10, tokensSalida: 5 },
    }),
    generarEstructurado: vi.fn().mockResolvedValue({
      valor: { resumen: 'ok' },
      modelo: 'modelo-resumen',
      uso: { tokensEntrada: 20, tokensSalida: 8 },
    }),
    ...overrides,
  };
}

function servicio(
  proveedor: ProveedorIA,
  limites = { porHora: 10, porDia: 50 },
) {
  return createIaService({
    proveedor,
    limites: createPoliticaLimites(limites),
    maxCaracteresEntrada: 100,
  });
}

async function capturar(promesa: Promise<unknown>): Promise<AppError> {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('Se esperaba un error y no hubo ninguno.');
}

const MENSAJES = [{ rol: 'usuario' as const, contenido: 'hola' }];

describe('IaService.generarTexto', () => {
  it('devuelve texto, modelo, uso y duracion', async () => {
    const ia = servicio(proveedorFake());

    const resultado = await ia.generarTexto({
      usuarioId: 'u1',
      tarea: 'asistente',
      mensajes: MENSAJES,
    });

    expect(resultado.texto).toBe('hola');
    expect(resultado.modelo).toBe('modelo-asistente');
    expect(resultado.uso).toEqual({ tokensEntrada: 10, tokensSalida: 5 });
    expect(resultado.duracionMs).toBeGreaterThanOrEqual(0);
  });

  it('rechaza una solicitud vacia', async () => {
    const ia = servicio(proveedorFake());

    const error = await capturar(
      ia.generarTexto({ usuarioId: 'u1', tarea: 'asistente', mensajes: [] }),
    );

    expect(error.status).toBe(400);
    expect(error.code).toBe('IA_SOLICITUD_INVALIDA');
  });

  it('rechaza una entrada mas larga que el tope', async () => {
    const ia = servicio(proveedorFake());

    const error = await capturar(
      ia.generarTexto({
        usuarioId: 'u1',
        tarea: 'asistente',
        mensajes: [{ rol: 'usuario', contenido: 'x'.repeat(200) }],
      }),
    );

    expect(error.status).toBe(413);
    expect(error.code).toBe('IA_SOLICITUD_DEMASIADO_GRANDE');
  });

  it('no llama al proveedor si la capacidad no esta disponible', async () => {
    const proveedor = proveedorFake({ soporta: () => false });
    const ia = servicio(proveedor);

    const error = await capturar(
      ia.generarTexto({
        usuarioId: 'u1',
        tarea: 'resumen',
        mensajes: MENSAJES,
      }),
    );

    expect(error.status).toBe(503);
    expect(error.code).toBe('IA_CAPACIDAD_NO_DISPONIBLE');
    expect(proveedor.generarTexto).not.toHaveBeenCalled();
  });

  it('corta cuando el usuario agota la cuota', async () => {
    const proveedor = proveedorFake();
    const ia = servicio(proveedor, { porHora: 1, porDia: 10 });
    const solicitud = {
      usuarioId: 'u1',
      tarea: 'asistente' as const,
      mensajes: MENSAJES,
    };

    await ia.generarTexto(solicitud);
    const error = await capturar(ia.generarTexto(solicitud));

    expect(error.status).toBe(429);
    expect(error.code).toBe('IA_CUOTA_EXCEDIDA');
    expect(proveedor.generarTexto).toHaveBeenCalledTimes(1);
  });
});

describe('IaService.generarEstructurado', () => {
  const validador = z.object({ resumen: z.string() });

  it('valida la salida y devuelve el dato tipado', async () => {
    const ia = servicio(proveedorFake());

    const resultado = await ia.generarEstructurado({
      usuarioId: 'u1',
      tarea: 'resumen',
      mensajes: MENSAJES,
      nombreEsquema: 'resumen',
      esquemaJson: { type: 'object' },
      validador,
    });

    expect(resultado.valor.resumen).toBe('ok');
  });

  it('rechaza una salida que no cumple el esquema', async () => {
    const proveedor = proveedorFake({
      generarEstructurado: vi.fn().mockResolvedValue({
        valor: { resumen: 42 },
        modelo: 'modelo-resumen',
        uso: { tokensEntrada: 1, tokensSalida: 1 },
      }),
    });
    const ia = servicio(proveedor);

    const error = await capturar(
      ia.generarEstructurado({
        usuarioId: 'u1',
        tarea: 'resumen',
        mensajes: MENSAJES,
        nombreEsquema: 'resumen',
        esquemaJson: { type: 'object' },
        validador,
      }),
    );

    expect(error.status).toBe(502);
    expect(error.code).toBe('IA_RESPUESTA_INVALIDA');
  });

  it('exige capacidad de vision cuando viaja una imagen', async () => {
    const proveedor = proveedorFake({
      soporta: (tarea) => tarea !== 'imagen',
    });
    const ia = servicio(proveedor);

    const error = await capturar(
      ia.generarEstructurado({
        usuarioId: 'u1',
        tarea: 'imagen',
        mensajes: MENSAJES,
        nombreEsquema: 'lote',
        esquemaJson: { type: 'object' },
        validador: z.object({ ok: z.boolean() }),
        imagen: { base64: 'AAAA', mime: 'image/png' },
      }),
    );

    expect(error.status).toBe(503);
    expect(error.code).toBe('IA_CAPACIDAD_NO_DISPONIBLE');
  });
});

describe('IaService.estado', () => {
  it('informa modelos, capacidades y cuota del usuario', () => {
    const ia = servicio(proveedorFake());

    const estado = ia.estado('u1');

    expect(estado.configurado).toBe(true);
    expect(estado.proveedor).toBe('fake');
    expect(estado.modelos.resumen).toBe('modelo-resumen');
    expect(estado.capacidades.asistente).toBe(true);
    expect(estado.cuota).toEqual({ restantesHora: 10, restantesDia: 50 });
  });
});
