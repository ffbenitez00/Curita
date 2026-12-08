import { describe, expect, it } from 'vitest';

import { direccionOrden, ordenarEnMemoria } from '../src/lib/orden.js';
import { listarEstudiosQuerySchema } from '../src/modules/estudio/estudio.schemas.js';
import { buscarFarmacoQuerySchema } from '../src/modules/farmaco/farmaco.schemas.js';
import { listarHospitalesQuerySchema } from '../src/modules/hospital/hospital.schemas.js';
import {
  listarLotesQuerySchema,
  listarRecetasQuerySchema,
} from '../src/modules/lote/lote.schemas.js';
import { listarPacientesQuerySchema } from '../src/modules/paciente/paciente.schemas.js';
import { listarProfesionalesQuerySchema } from '../src/modules/profesional/profesional.schemas.js';
import { listarUsuariosQuerySchema } from '../src/modules/usuario/usuario.schemas.js';

type Fila = { id: string; valor: string | number | null };

const filas: Fila[] = [
  { id: 'a', valor: 'beta' },
  { id: 'b', valor: null },
  { id: 'c', valor: 'alfa' },
  { id: 'd', valor: '' },
  { id: 'e', valor: 'Alfa' },
];

function ordenar(direccion: 'asc' | 'desc'): Fila[] {
  return ordenarEnMemoria(
    filas,
    (fila) => fila.valor,
    direccion,
    (fila) => fila.id,
  );
}

describe('ordenarEnMemoria', () => {
  it('ordena ascendente y deja nulos y vacíos al final', () => {
    expect(ordenar('asc').map((fila) => fila.id)).toEqual([
      'c',
      'e',
      'a',
      'b',
      'd',
    ]);
  });

  it('ordena descendente y mantiene nulos y vacíos al final', () => {
    expect(ordenar('desc').map((fila) => fila.id)).toEqual([
      'a',
      'c',
      'e',
      'b',
      'd',
    ]);
  });

  it('usa el id como desempate estable', () => {
    const empatados: Fila[] = [
      { id: 'z', valor: 'igual' },
      { id: 'a', valor: 'igual' },
      { id: 'm', valor: 'igual' },
    ];

    const resultado = ordenarEnMemoria(
      empatados,
      (fila) => fila.valor,
      'desc',
      (fila) => fila.id,
    );

    expect(resultado.map((fila) => fila.id)).toEqual(['a', 'm', 'z']);
  });

  it('ignora tildes y mayúsculas al ordenar texto', () => {
    const acentuados: Fila[] = [
      { id: 'a', valor: 'Zapata' },
      { id: 'b', valor: 'Álvarez' },
      { id: 'c', valor: 'Ávila' },
      { id: 'd', valor: 'Benítez' },
    ];

    const resultado = ordenarEnMemoria(
      acentuados,
      (fila) => fila.valor,
      'asc',
      (fila) => fila.id,
    );

    expect(resultado.map((fila) => fila.id)).toEqual(['b', 'c', 'd', 'a']);
  });
});

describe('direccionOrden', () => {
  it('cae en ascendente cuando falta o es inválida', () => {
    expect(direccionOrden()).toBe('asc');
    expect(direccionOrden(undefined)).toBe('asc');
    expect(direccionOrden('desc')).toBe('desc');
  });
});

const UUID = '00000000-0000-4000-8000-000000000001';

describe('schemas de ordenamiento', () => {
  it('acepta apellido y nombre en los listados de personas', () => {
    const casos = [
      [listarUsuariosQuerySchema, {}],
      [listarProfesionalesQuerySchema, {}],
      [listarPacientesQuerySchema, {}],
      [listarEstudiosQuerySchema, {}],
      [listarRecetasQuerySchema, { hospitalId: UUID }],
    ] as const;

    for (const [schema, base] of casos) {
      expect(schema.safeParse({ ...base, orden: 'apellido' }).success).toBe(
        true,
      );
      expect(schema.safeParse({ ...base, orden: 'nombre' }).success).toBe(true);
    }
  });

  it('acepta orden y dirección válidos en todos los listados', () => {
    const casos = [
      [listarUsuariosQuerySchema, { orden: 'roles', direccion: 'desc' }],
      [listarProfesionalesQuerySchema, { orden: 'tipo', direccion: 'asc' }],
      [listarPacientesQuerySchema, { orden: 'contacto', direccion: 'desc' }],
      [listarEstudiosQuerySchema, { orden: 'estado', direccion: 'asc' }],
      [buscarFarmacoQuerySchema, { orden: 'presentacion', direccion: 'desc' }],
      [
        listarLotesQuerySchema,
        { hospitalId: UUID, orden: 'vencimiento', direccion: 'asc' },
      ],
      [
        listarRecetasQuerySchema,
        { hospitalId: UUID, orden: 'pendientes', direccion: 'desc' },
      ],
      [listarHospitalesQuerySchema, { orden: 'estado', direccion: 'asc' }],
    ] as const;

    for (const [schema, input] of casos) {
      expect(schema.safeParse(input).success).toBe(true);
    }
  });

  it('rechaza una columna desconocida', () => {
    expect(
      listarUsuariosQuerySchema.safeParse({ orden: 'passwordHash' }).success,
    ).toBe(false);
    expect(
      listarHospitalesQuerySchema.safeParse({ orden: 'cantidad' }).success,
    ).toBe(false);
  });

  it('rechaza una dirección inválida', () => {
    expect(
      listarPacientesQuerySchema.safeParse({ direccion: 'arriba' }).success,
    ).toBe(false);
  });

  it('conserva los filtros junto con el orden', () => {
    const result = listarUsuariosQuerySchema.safeParse({
      q: 'ana',
      rol: 'MEDICO',
      estado: 'todos',
      orden: 'apellido',
      direccion: 'desc',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.q).toBe('ana');
      expect(result.data.rol).toBe('MEDICO');
      expect(result.data.estado).toBe('todos');
      expect(result.data.orden).toBe('apellido');
      expect(result.data.direccion).toBe('desc');
    }
  });
});
