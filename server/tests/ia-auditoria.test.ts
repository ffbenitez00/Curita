import { describe, expect, it } from 'vitest';

import { descriptorIA } from '../src/modules/ia/auditoria.js';
import { redactarDatos } from '../src/modules/auditoria/auditoria.service.js';

describe('descriptorIA', () => {
  it('registra metadatos de la operacion sin contenido', () => {
    const descriptor = descriptorIA({
      tarea: 'resumen',
      accion: 'generar',
      exito: true,
      duracionMs: 1200,
      modelo: 'openai/gpt-oss-120b',
      consumoEntrada: 800,
      consumoSalida: 300,
      idEntidad: 'p1',
    });

    expect(descriptor.modulo).toBe('ia');
    expect(descriptor.entidad).toBe('ia');
    expect(descriptor.idEntidad).toBe('p1');
    expect(descriptor.descripcion).toContain('resumen clínico');
    expect(descriptor.datos).toEqual({
      tarea: 'resumen',
      exito: true,
      duracionMs: 1200,
      modelo: 'openai/gpt-oss-120b',
      consumoEntrada: 800,
      consumoSalida: 300,
    });
  });

  it('marca el fallo en la descripcion', () => {
    const descriptor = descriptorIA({
      tarea: 'imagen',
      accion: 'generar',
      exito: false,
      duracionMs: 50,
    });

    expect(descriptor.descripcion.startsWith('Falló')).toBe(true);
    expect(descriptor.datos?.modelo).toBeNull();
  });
});

describe('redactarDatos', () => {
  it('redacta texto clinico y material de IA', () => {
    const redactado = redactarDatos({
      observacion: 'El paciente refiere dolor',
      diagnostico: 'Lumbalgia',
      prompt: 'Resumí esto',
      respuesta: 'Texto generado',
      historial: { turnos: [] },
      imagen: 'data:image/png;base64,AAAA',
      transcripcion: 'audio',
    }) as Record<string, unknown>;

    expect(redactado.observacion).toBe('[redactado]');
    expect(redactado.diagnostico).toBe('[redactado]');
    expect(redactado.prompt).toBe('[redactado]');
    expect(redactado.respuesta).toBe('[redactado]');
    expect(redactado.historial).toBe('[redactado]');
    expect(redactado.imagen).toBe('[redactado]');
    expect(redactado.transcripcion).toBe('[redactado]');
  });

  it('conserva los metadatos de consumo que usa el control de coste', () => {
    const descriptor = descriptorIA({
      tarea: 'asistente',
      accion: 'consultar',
      exito: true,
      duracionMs: 200,
      modelo: 'openai/gpt-oss-20b',
      consumoEntrada: 120,
      consumoSalida: 40,
    });

    const redactado = redactarDatos(descriptor.datos) as Record<
      string,
      unknown
    >;

    expect(redactado.consumoEntrada).toBe(120);
    expect(redactado.consumoSalida).toBe(40);
    expect(redactado.modelo).toBe('openai/gpt-oss-20b');
  });
});
