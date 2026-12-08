import { describe, expect, it } from 'vitest';

import type { Executor } from '../src/db.js';
import {
  condicion,
  estadoEstudio,
  estudio,
  estudioCondicion,
  paciente,
  persona,
} from '../src/db/schema/index.js';
import {
  createEstudioRepository,
  type TransactionRunner,
} from '../src/modules/estudio/estudio.repository.js';

type Statement = {
  op: 'select' | 'insert' | 'update';
  tabla: string;
  joins?: string[];
  limit?: number;
  valores?: unknown;
  onConflict?: boolean;
};

const TABLAS: Record<string, unknown> = {
  estudio,
  estado_estudio: estadoEstudio,
  estudio_condicion: estudioCondicion,
  condicion,
  paciente,
  persona,
};

function nombreDe(tabla: unknown): string {
  for (const [nombre, candidato] of Object.entries(TABLAS)) {
    if (candidato === tabla) {
      return nombre;
    }
  }
  return 'desconocida';
}

const ETAPAS = [
  'from',
  'innerJoin',
  'leftJoin',
  'where',
  'orderBy',
  'limit',
  'offset',
  'values',
  'set',
  'returning',
  'onConflictDoNothing',
] as const;

function crearExecutor(responder: (sql: Statement) => unknown) {
  const statements: Statement[] = [];

  function crearBuilder(sql: Statement): Record<string, unknown> {
    const builder: Record<string, unknown> = {};

    for (const etapa of ETAPAS) {
      builder[etapa] = (...args: unknown[]) => {
        const siguiente: Statement = { ...sql };
        if (etapa === 'from') {
          siguiente.tabla = nombreDe(args[0]);
        }
        if (etapa === 'innerJoin' || etapa === 'leftJoin') {
          siguiente.joins = [...(sql.joins ?? []), nombreDe(args[0])];
        }
        if (etapa === 'values' || etapa === 'set') {
          siguiente.valores = args[0];
        }
        if (etapa === 'limit') {
          siguiente.limit = args[0] as number;
        }
        if (etapa === 'onConflictDoNothing') {
          siguiente.onConflict = true;
        }
        return crearBuilder(siguiente);
      };
    }

    builder.then = (
      onFulfilled?: (value: unknown) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => {
      statements.push(sql);
      return Promise.resolve(responder(sql)).then(onFulfilled, onRejected);
    };

    return builder;
  }

  const executor = {
    select: () => crearBuilder({ op: 'select', tabla: 'desconocida' }),
    insert: (tabla: unknown) =>
      crearBuilder({ op: 'insert', tabla: nombreDe(tabla) }),
    update: (tabla: unknown) =>
      crearBuilder({ op: 'update', tabla: nombreDe(tabla) }),
  } as unknown as Executor;

  return { executor, statements };
}

function repoCon(responder: (sql: Statement) => unknown) {
  const { executor, statements } = crearExecutor(responder);
  const transaction: TransactionRunner = (fn) => fn(executor);
  return {
    statements,
    repository: createEstudioRepository(executor, transaction),
  };
}

const esPagina = (sql: Statement) =>
  sql.op === 'select' && sql.tabla === 'estudio' && sql.limit !== undefined;

describe('createEstudioRepository.crear', () => {
  it('inserta el estudio, su estado inicial y las condiciones en una transaccion', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.tabla === 'estudio') {
        return [{ id: 'e1' }];
      }
      return [];
    });

    const resultado = await repository.crear({
      idPaciente: 'p1',
      idHospital: 'h1',
      descripcion: 'Hemograma',
      fechaEstudio: null,
      observaciones: null,
      adjuntoUrl: null,
      idCondiciones: ['c1', 'c2'],
      adjuntos: [],
      idUsuario: null,
    });

    expect(resultado).toEqual({ id: 'e1' });

    const orden = statements.map((sql) => sql.tabla);
    expect(orden).toEqual(['estudio', 'estado_estudio', 'estudio_condicion']);

    const [estudioInsert, estadoInsert, condiciones] = statements;
    expect(estudioInsert.valores).toEqual({
      idPaciente: 'p1',
      idHospital: 'h1',
      descripcion: 'Hemograma',
      fechaEstudio: null,
      observaciones: null,
      adjuntoUrl: null,
    });
    // El estado inicial es `pendiente` y sin autor: lo pone el servicio, no
    // el cliente.
    expect(estadoInsert.valores).toEqual({
      idEstudio: 'e1',
      idUsuario: null,
      estado: 'pendiente',
    });
    expect(condiciones.valores).toEqual([
      { idEstudio: 'e1', idCondicion: 'c1' },
      { idEstudio: 'e1', idCondicion: 'c2' },
    ]);
    // Repetir una condicion no debe romper la creacion.
    expect(condiciones.onConflict).toBe(true);
  });

  it('propaga el fallo del insert de estado sin llegar a las condiciones', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.tabla === 'estudio') {
        return [{ id: 'e1' }];
      }
      if (sql.tabla === 'estado_estudio') {
        throw new Error('estado_estudio no se pudo insertar');
      }
      return [];
    });

    await expect(
      repository.crear({
        idPaciente: 'p1',
        idHospital: null,
        descripcion: 'Hemograma',
        fechaEstudio: null,
        observaciones: null,
        adjuntoUrl: null,
        idCondiciones: ['c1'],
        adjuntos: [],
        idUsuario: null,
      }),
    ).rejects.toThrow('estado_estudio no se pudo insertar');

    // El estudio se habria insertado igual, pero la transaccion lo revierte:
    // lo que se observa aqui es que no se sigo hacia las condiciones.
    expect(statements.map((sql) => sql.tabla)).toEqual([
      'estudio',
      'estado_estudio',
    ]);
  });

  it('sin condiciones solo inserta estudio y estado', async () => {
    const { repository, statements } = repoCon((sql) =>
      sql.tabla === 'estudio' ? [{ id: 'e1' }] : [],
    );

    await repository.crear({
      idPaciente: 'p1',
      idHospital: null,
      descripcion: 'Hemograma',
      fechaEstudio: null,
      observaciones: null,
      adjuntoUrl: null,
      idCondiciones: [],
      adjuntos: [],
      idUsuario: null,
    });

    expect(statements.map((sql) => sql.tabla)).toEqual([
      'estudio',
      'estado_estudio',
    ]);
  });
});

describe('createEstudioRepository.listar', () => {
  it('resuelve el estado vigente de cada estudio', async () => {
    const { repository } = repoCon((sql) => {
      if (esPagina(sql)) {
        return [
          {
            id: 'e1',
            idPaciente: 'p1',
            idHospital: 'h1',
            descripcion: 'Hemograma',
            adjuntoUrl: null,
            fechaAlta: new Date('2026-01-01T00:00:00Z'),
          },
        ];
      }
      if (sql.tabla === 'estado_estudio') {
        // Vienen ordenadas por numero descendente: la primera de cada estudio
        // es la vigente.
        return [
          { idEstudio: 'e1', numero: 3, estado: 'aceptado' },
          { idEstudio: 'e1', numero: 2, estado: 'en_revision' },
          { idEstudio: 'e1', numero: 1, estado: 'pendiente' },
        ];
      }
      return [{ total: 1 }];
    });

    const { filas, total } = await repository.listar({ limit: 20, offset: 0 });

    expect(total).toBe(1);
    expect(filas[0].estado).toBe('aceptado');
    expect(filas[0].numeroEstado).toBe(3);
  });

  it('deja estado en null si el estudio no tiene estados activos', async () => {
    const { repository } = repoCon((sql) => {
      if (esPagina(sql)) {
        return [
          {
            id: 'e1',
            idPaciente: 'p1',
            idHospital: null,
            descripcion: 'Hemograma',
            adjuntoUrl: null,
            fechaAlta: new Date('2026-01-01T00:00:00Z'),
          },
        ];
      }
      return [{ total: 1 }];
    });

    const { filas } = await repository.listar({ limit: 20, offset: 0 });

    expect(filas[0].estado).toBeNull();
    expect(filas[0].numeroEstado).toBeNull();
  });

  it('no consulta estados si la pagina viene vacia', async () => {
    const { repository, statements } = repoCon((sql) =>
      esPagina(sql) ? [] : [{ total: 0 }],
    );

    const { filas, total } = await repository.listar({ limit: 20, offset: 0 });

    expect(filas).toEqual([]);
    expect(total).toBe(0);
    expect(statements.some((sql) => sql.tabla === 'estado_estudio')).toBe(
      false,
    );
  });

  it('resuelve la identidad del paciente con un join', async () => {
    const { repository, statements } = repoCon((sql) =>
      esPagina(sql) ? [] : [{ total: 0 }],
    );

    await repository.listar({ limit: 20, offset: 0 });

    const pagina = statements.find(esPagina);
    expect(pagina?.joins).toEqual(['paciente', 'persona']);
  });
});

describe('createEstudioRepository.registrarEstado', () => {
  it('devuelve la fila insertada', async () => {
    const fecha = new Date('2026-03-01T00:00:00Z');
    const { repository, statements } = repoCon(() => [
      {
        numero: 2,
        estado: 'en_revision',
        idUsuario: 'u1',
        observacion: null,
        fecha,
      },
    ]);

    const resultado = await repository.registrarEstado({
      idEstudio: 'e1',
      idUsuario: 'u1',
      estado: 'en_revision',
    });

    expect(resultado).toEqual({
      numero: 2,
      estado: 'en_revision',
      idUsuario: 'u1',
      observacion: null,
      fecha,
    });
    expect(statements[0].valores).toEqual({
      idEstudio: 'e1',
      idUsuario: 'u1',
      estado: 'en_revision',
      observacion: null,
    });
  });
});

describe('createEstudioRepository.obtenerEstadoActual', () => {
  it('devuelve undefined si no hay estados', async () => {
    const { repository } = repoCon(() => []);

    await expect(repository.obtenerEstadoActual('e1')).resolves.toBeUndefined();
  });

  it('filtra por estudio y toma un solo registro', async () => {
    const fecha = new Date('2026-03-01T00:00:00Z');
    const { repository, statements } = repoCon(() => [
      { numero: 3, estado: 'aceptado', idUsuario: 'u1', fecha },
    ]);

    const resultado = await repository.obtenerEstadoActual('e1');

    expect(resultado).toEqual({
      numero: 3,
      estado: 'aceptado',
      idUsuario: 'u1',
      fecha,
    });
    expect(statements[0].tabla).toBe('estado_estudio');
    expect(statements[0].limit).toBe(1);
  });
});
