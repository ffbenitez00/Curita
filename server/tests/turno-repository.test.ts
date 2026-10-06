import { describe, expect, it } from 'vitest';

import type { Executor } from '../src/db.js';
import {
  consultorio,
  estadoTurno,
  turno,
  visita,
} from '../src/db/schema/index.js';
import {
  createTurnoRepository,
  type TransactionRunner,
} from '../src/modules/turno/turno.repository.js';

type Statement = {
  op: 'select' | 'insert';
  tabla: string;
  limit?: number;
  valores?: unknown;
};

const TABLAS: Record<string, unknown> = {
  turno,
  estado_turno: estadoTurno,
  consultorio,
  visita,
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
        if (etapa === 'values' || etapa === 'set') {
          siguiente.valores = args[0];
        }
        if (etapa === 'limit') {
          siguiente.limit = args[0] as number;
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
    select: () => crearBuilder({ op: 'select', tabla: 'sin-tabla' }),
    insert: (tabla: unknown) =>
      crearBuilder({ op: 'insert', tabla: nombreDe(tabla) }),
  } as unknown as Executor;

  return { executor, statements };
}

function repoCon(responder: (sql: Statement) => unknown) {
  const { executor, statements } = crearExecutor(responder);
  const transaction: TransactionRunner = (fn) => fn(executor);
  return {
    statements,
    repository: createTurnoRepository(executor, transaction),
  };
}

const CREAR = {
  idHospital: 'h1',
  idPersona: 'med1',
  idEspecialidad: 'e1',
  fecha: '2026-03-10',
  horaInicio: '09:00',
  horaFin: '10:00',
};

/** `select uno from turno limit 1` es la consulta de superposicion. */
const esBusquedaDeSuperposicion = (sql: Statement) =>
  sql.op === 'select' && sql.tabla === 'turno' && sql.limit === 1;

describe('createTurnoRepository.crear', () => {
  it('inserta el turno y su estado inicial disponible en una transaccion', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        return [{ id: 't1' }];
      }
      return [];
    });

    const resultado = await repository.crear(CREAR);

    expect(resultado).toEqual({ id: 't1', superpuesto: false });
    expect(statements.map((sql) => sql.tabla)).toEqual([
      'turno', // busqueda de superposicion
      'turno', // insert
      'estado_turno',
    ]);

    const [busqueda, insercion, estado] = statements;
    expect(busqueda.op).toBe('select');
    expect(insercion.valores).toEqual(CREAR);
    // El estado inicial es `disponible` y sin autor, paciente ni consultorio.
    expect(estado.valores).toEqual({
      idTurno: 't1',
      idUsuario: null,
      idPaciente: null,
      idConsultorio: null,
      estado: 'disponible',
    });
  });

  it('no inserta nada si el turno se superpone', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (esBusquedaDeSuperposicion(sql)) {
        return [{ uno: 1 }];
      }
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        return [{ id: 't1' }];
      }
      return [];
    });

    const resultado = await repository.crear(CREAR);

    expect(resultado).toEqual({ id: null, superpuesto: true });
    expect(statements.filter((sql) => sql.op === 'insert')).toEqual([]);
  });

  it('detecta la superposicion antes de insertar el turno', async () => {
    const orden: string[] = [];
    const { repository } = repoCon((sql) => {
      orden.push(`${sql.op}:${sql.tabla}`);
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        return [{ id: 't1' }];
      }
      return [];
    });

    await repository.crear(CREAR);

    expect(orden).toEqual([
      'select:turno',
      'insert:turno',
      'insert:estado_turno',
    ]);
  });

  it('no inserta el estado si el insert del turno falla', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        throw new Error('no se pudo insertar el turno');
      }
      return [];
    });

    await expect(repository.crear(CREAR)).rejects.toThrow(
      'no se pudo insertar el turno',
    );
    expect(statements.some((sql) => sql.tabla === 'estado_turno')).toBe(false);
  });
});

describe('createTurnoRepository.listar', () => {
  it('resuelve el estado vigente de cada turno', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno' && sql.limit === 50) {
        return [
          {
            id: 't1',
            fecha: '2026-03-10',
            horaInicio: '09:00:00',
            horaFin: '10:00:00',
            idPersona: 'med1',
            idEspecialidad: 'e1',
          },
        ];
      }
      if (sql.tabla === 'estado_turno') {
        return [
          {
            idTurno: 't1',
            numero: 3,
            estado: 'atendido',
            idUsuario: 'u1',
            idPaciente: 'p1',
            idConsultorio: 'c1',
            fecha: new Date('2026-01-01T00:00:00Z'),
          },
          {
            idTurno: 't1',
            numero: 2,
            estado: 'en_atencion',
            idUsuario: 'u1',
            idPaciente: 'p1',
            idConsultorio: null,
            fecha: new Date('2026-01-01T00:00:00Z'),
          },
        ];
      }
      return [{ total: 1 }];
    });

    const { filas, total } = await repository.listar({
      idHospital: 'h1',
      fecha: '2026-03-10',
      limit: 50,
      offset: 0,
    });

    expect(total).toBe(1);
    // Vienen ordenadas por numero descendente: la primera es la vigente.
    expect(filas[0].estado).toBe('atendido');
    expect(filas[0].idConsultorio).toBe('c1');
    expect(filas[0].idPaciente).toBe('p1');
  });

  it('deja el estado en null si el turno no tiene estados', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno' && sql.limit === 50) {
        return [
          {
            id: 't1',
            fecha: '2026-03-10',
            horaInicio: '09:00:00',
            horaFin: '10:00:00',
            idPersona: 'med1',
            idEspecialidad: 'e1',
          },
        ];
      }
      return [{ total: 1 }];
    });

    const { filas } = await repository.listar({
      idHospital: 'h1',
      fecha: '2026-03-10',
      limit: 50,
      offset: 0,
    });

    expect(filas[0].estado).toBeNull();
    expect(filas[0].idConsultorio).toBeNull();
  });

  it('no consulta estados si la pagina viene vacia', async () => {
    const { repository, statements } = repoCon((sql) =>
      sql.op === 'select' && sql.tabla === 'turno' && sql.limit === 50
        ? []
        : [{ total: 0 }],
    );

    await repository.listar({
      idHospital: 'h1',
      fecha: '2026-03-10',
      limit: 50,
      offset: 0,
    });

    expect(statements.some((sql) => sql.tabla === 'estado_turno')).toBe(false);
  });
});

describe('createTurnoRepository.obtenerEstado', () => {
  it('filtra por turno y numero', async () => {
    const { repository, statements } = repoCon(() => [
      {
        numero: 4,
        estado: 'en_atencion',
        idUsuario: 'u1',
        idPaciente: 'p1',
        idConsultorio: null,
        fecha: new Date('2026-01-01T00:00:00Z'),
      },
    ]);

    const resultado = await repository.obtenerEstado({
      idTurno: 't1',
      numero: 4,
    });

    expect(resultado?.estado).toBe('en_atencion');
    expect(statements[0].tabla).toBe('estado_turno');
    expect(statements[0].limit).toBe(1);
  });

  it('devuelve undefined si no existe', async () => {
    const { repository } = repoCon(() => []);

    await expect(
      repository.obtenerEstado({ idTurno: 't1', numero: 99 }),
    ).resolves.toBeUndefined();
  });
});

describe('createTurnoRepository.obtenerTurno', () => {
  it('devuelve el hospital del turno', async () => {
    const { repository } = repoCon(() => [{ id: 't1', idHospital: 'h1' }]);

    await expect(repository.obtenerTurno('t1')).resolves.toEqual({
      id: 't1',
      idHospital: 'h1',
    });
  });

  it('devuelve undefined si no existe', async () => {
    const { repository } = repoCon(() => []);

    await expect(repository.obtenerTurno('t1')).resolves.toBeUndefined();
  });
});

describe('createTurnoRepository.registrarVisita', () => {
  it('inserta la visita con su numero de estado', async () => {
    const { repository, statements } = repoCon(() => [{ id: 'v1' }]);

    await expect(
      repository.registrarVisita({
        idPaciente: 'p1',
        idTurno: 't1',
        numeroEstadoTurno: 4,
        observacion: 'ok',
        diagnostico: null,
      }),
    ).resolves.toEqual({ id: 'v1' });

    expect(statements[0].tabla).toBe('visita');
    expect(statements[0].valores).toEqual({
      idPaciente: 'p1',
      idTurno: 't1',
      numeroEstadoTurno: 4,
      observacion: 'ok',
      diagnostico: null,
    });
  });
});

describe('createTurnoRepository.consultorios', () => {
  it('crea el consultorio en el hospital', async () => {
    const { repository, statements } = repoCon(() => [{ id: 'c1' }]);

    await expect(
      repository.crearConsultorio({ idHospital: 'h1', numero: 3 }),
    ).resolves.toEqual({ id: 'c1' });

    expect(statements[0].tabla).toBe('consultorio');
    expect(statements[0].valores).toEqual({ idHospital: 'h1', numero: 3 });
  });

  it('lista los consultorios', async () => {
    const consultorios = [{ id: 'c1', numero: 1, idHospital: 'h1' }];
    const { repository, statements } = repoCon(() => consultorios);

    await expect(repository.listarConsultorios('h1')).resolves.toEqual(
      consultorios,
    );
    expect(statements[0].tabla).toBe('consultorio');
  });
});
