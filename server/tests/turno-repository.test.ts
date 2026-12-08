import { describe, expect, it } from 'vitest';

import type { Executor } from '../src/db.js';
import {
  consultorio,
  especialidad,
  estadoTurno,
  hospital,
  medicoEspecialidad,
  paciente,
  persona,
  turno,
  visita,
} from '../src/db/schema/index.js';
import {
  createTurnoRepository,
  type TransactionRunner,
} from '../src/modules/turno/turno.repository.js';

type Statement = {
  op: 'select' | 'insert' | 'update';
  tabla: string;
  limit?: number;
  valores?: unknown;
};

const TABLAS: Record<string, unknown> = {
  turno,
  estado_turno: estadoTurno,
  consultorio,
  medico_especialidad: medicoEspecialidad,
  visita,
  hospital,
  paciente,
  persona,
  especialidad,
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
  'for',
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
    repository: createTurnoRepository(executor, transaction),
  };
}

const CREAR = {
  idHospital: 'h1',
  idPersona: 'med1',
  idEspecialidad: 'e1',
  idConsultorio: null,
  fecha: '2099-03-10',
  horaInicio: '09:00',
  horaFin: '10:00',
};

/** `select uno from turno limit 1` es una consulta de superposicion. */
const esBusquedaDeSuperposicion = (sql: Statement) =>
  sql.op === 'select' && sql.tabla === 'turno' && sql.limit === 1;

describe('createTurnoRepository.crear', () => {
  it('inserta el turno con su consultorio y el estado inicial disponible', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        return [{ id: 't1' }];
      }
      return [];
    });

    const resultado = await repository.crear(CREAR);

    expect(resultado).toEqual({ id: 't1', conflicto: null });
    expect(statements.map((sql) => sql.tabla)).toEqual([
      'turno', // busqueda de superposicion
      'turno', // insert
      'estado_turno',
    ]);

    const [busqueda, insercion, estado] = statements;
    expect(busqueda.op).toBe('select');
    expect(insercion.valores).toEqual(CREAR);
    // El estado inicial es `disponible` y sin autor ni paciente.
    expect(estado.valores).toEqual({
      idTurno: 't1',
      idUsuario: null,
      idPaciente: null,
      estado: 'disponible',
    });
  });

  it('no inserta nada si el turno se superpone con otro del medico', async () => {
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

    expect(resultado).toEqual({ id: null, conflicto: 'medico' });
    expect(statements.filter((sql) => sql.op === 'insert')).toEqual([]);
  });

  it('detecta el solapamiento del consultorio cuando el medico esta libre', async () => {
    let busquedas = 0;
    const { repository, statements } = repoCon((sql) => {
      if (esBusquedaDeSuperposicion(sql)) {
        busquedas += 1;
        // 1 = medico (libre), 2 = consultorio (ocupado).
        return busquedas === 2 ? [{ uno: 1 }] : [];
      }
      return [];
    });

    const resultado = await repository.crear({
      ...CREAR,
      idConsultorio: 'c1',
    });

    expect(resultado).toEqual({ id: null, conflicto: 'consultorio' });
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

describe('createTurnoRepository.crearTanda', () => {
  const TANDA = {
    idHospital: 'h1',
    idPersona: 'med1',
    idEspecialidad: 'e1',
    idConsultorio: null,
    slots: [
      { fecha: '2099-03-10', horaInicio: '09:00', horaFin: '10:00' },
      { fecha: '2099-03-10', horaInicio: '10:00', horaFin: '11:00' },
    ],
  };

  it('inserta un turno y su estado por cada slot libre', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        return [{ id: 't1' }];
      }
      return [];
    });

    await expect(repository.crearTanda(TANDA)).resolves.toEqual({
      creados: 2,
      omitidos: [],
    });

    expect(
      statements.filter((sql) => sql.op === 'insert' && sql.tabla === 'turno'),
    ).toHaveLength(2);
    expect(
      statements.filter(
        (sql) => sql.op === 'insert' && sql.tabla === 'estado_turno',
      ),
    ).toHaveLength(2);
  });

  it('usa el estado inicial pedido para cada slot', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        return [{ id: 't1' }];
      }
      return [];
    });

    await repository.crearTanda({ ...TANDA, estadoInicial: 'inactivo' });

    const estados = statements.filter(
      (sql) => sql.op === 'insert' && sql.tabla === 'estado_turno',
    );
    expect(estados).toHaveLength(2);
    for (const estado of estados) {
      expect(estado.valores).toEqual(
        expect.objectContaining({ estado: 'inactivo' }),
      );
    }
  });

  it('omite el slot que se superpone y sigue con el resto', async () => {
    let busquedas = 0;
    const { repository } = repoCon((sql) => {
      if (esBusquedaDeSuperposicion(sql)) {
        busquedas += 1;
        return busquedas === 2 ? [{ uno: 1 }] : [];
      }
      if (sql.op === 'insert' && sql.tabla === 'turno') {
        return [{ id: 't1' }];
      }
      return [];
    });

    await expect(repository.crearTanda(TANDA)).resolves.toEqual({
      creados: 1,
      omitidos: [{ ...TANDA.slots[1], motivo: 'medico' }],
    });
  });
});

describe('createTurnoRepository.listar', () => {
  it('resuelve el estado vigente de cada turno', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno' && sql.limit === 50) {
        return [
          {
            id: 't1',
            fecha: '2099-03-10',
            horaInicio: '09:00:00',
            horaFin: '10:00:00',
            idPersona: 'med1',
            idEspecialidad: 'e1',
            idConsultorio: 'c1',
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
            fecha: new Date('2026-01-01T00:00:00Z'),
          },
          {
            idTurno: 't1',
            numero: 2,
            estado: 'en_atencion',
            idUsuario: 'u1',
            idPaciente: 'p1',
            fecha: new Date('2026-01-01T00:00:00Z'),
          },
        ];
      }
      return [{ total: 1 }];
    });

    const { filas, total } = await repository.listar({
      idHospital: 'h1',
      fechaDesde: '2099-03-10',
      fechaHasta: '2099-03-10',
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
            fecha: '2099-03-10',
            horaInicio: '09:00:00',
            horaFin: '10:00:00',
            idPersona: 'med1',
            idEspecialidad: 'e1',
            idConsultorio: null,
          },
        ];
      }
      return [{ total: 1 }];
    });

    const { filas } = await repository.listar({
      idHospital: 'h1',
      fechaDesde: '2099-03-10',
      fechaHasta: '2099-03-10',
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
      fechaDesde: '2099-03-10',
      fechaHasta: '2099-03-10',
      limit: 50,
      offset: 0,
    });

    expect(statements.some((sql) => sql.tabla === 'estado_turno')).toBe(false);
  });

  it('lista sin hospital y devuelve el hospital de cada fila', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno' && sql.limit === 50) {
        return [
          {
            id: 't1',
            idHospital: 'h1',
            hospitalNombre: 'Hospital Central',
            fecha: '2099-03-10',
            horaInicio: '09:00:00',
            horaFin: '10:00:00',
            idPersona: 'med1',
            idEspecialidad: 'e1',
            idConsultorio: null,
            minutosTolerancia: 0,
          },
        ];
      }
      return [{ total: 1 }];
    });

    const { filas } = await repository.listar({
      // Sin idHospital: portal del paciente global.
      fechaDesde: '2099-03-10',
      fechaHasta: '2099-03-10',
      limit: 50,
      offset: 0,
    });

    expect(filas[0].idHospital).toBe('h1');
    expect(filas[0].hospitalNombre).toBe('Hospital Central');
  });
});

describe('createTurnoRepository.actualizarConsultorio', () => {
  const TURNO_ACTUAL = {
    id: 't1',
    idHospital: 'h1',
    idPersona: 'med1',
    idEspecialidad: 'e1',
    idConsultorio: null,
    fecha: '2099-03-10',
    horaInicio: '09:00',
    horaFin: '10:00',
  };

  const ESTADO_DISPONIBLE = {
    numero: 1,
    estado: 'disponible',
    idUsuario: null,
    idPaciente: null,
    fecha: new Date('2026-01-01T00:00:00Z'),
  };

  it('actualiza el consultorio si el turno esta habilitado y libre', async () => {
    let llamadasTurno = 0;
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        llamadasTurno += 1;
        return llamadasTurno === 1 ? [TURNO_ACTUAL] : [];
      }
      if (sql.op === 'select' && sql.tabla === 'estado_turno') {
        return [ESTADO_DISPONIBLE];
      }
      return [];
    });

    await expect(
      repository.actualizarConsultorio({
        idTurno: 't1',
        idHospital: 'h1',
        idConsultorio: 'c1',
      }),
    ).resolves.toEqual({ actualizado: true });

    const update = statements.find(
      (sql) => sql.op === 'update' && sql.tabla === 'turno',
    );
    expect(update?.valores).toMatchObject({ idConsultorio: 'c1' });
  });

  it('devuelve no_encontrado si el turno no existe', async () => {
    const { repository } = repoCon(() => []);

    await expect(
      repository.actualizarConsultorio({
        idTurno: 't1',
        idHospital: 'h1',
        idConsultorio: null,
      }),
    ).resolves.toEqual({ actualizado: false, motivo: 'no_encontrado' });
  });

  it('no permite reasignar un turno ya atendido', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        return [TURNO_ACTUAL];
      }
      return [{ ...ESTADO_DISPONIBLE, estado: 'atendido' }];
    });

    await expect(
      repository.actualizarConsultorio({
        idTurno: 't1',
        idHospital: 'h1',
        idConsultorio: 'c1',
      }),
    ).resolves.toEqual({ actualizado: false, motivo: 'estado_no_habilitado' });
  });

  it('detecta el consultorio ocupado', async () => {
    let llamadasTurno = 0;
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        llamadasTurno += 1;
        if (llamadasTurno === 1) {
          return [TURNO_ACTUAL];
        }
        // Medico libre, consultorio ocupado.
        return llamadasTurno === 3 ? [{ uno: 1 }] : [];
      }
      return [ESTADO_DISPONIBLE];
    });

    await expect(
      repository.actualizarConsultorio({
        idTurno: 't1',
        idHospital: 'h1',
        idConsultorio: 'c1',
      }),
    ).resolves.toEqual({ actualizado: false, motivo: 'consultorio' });
  });
});

describe('createTurnoRepository.darDeBaja', () => {
  it('da de baja disponible y registra la cancelacion del solicitado', async () => {
    const estados: Record<string, string> = {
      t1: 'disponible',
      t2: 'solicitado',
    };
    let turnoSelects = 0;
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        turnoSelects += 1;
        return [{ id: `t${turnoSelects}`, idHospital: 'h1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'estado_turno') {
        return [
          {
            numero: 1,
            estado: estados[`t${turnoSelects}`],
            idUsuario: null,
            idPaciente: 'p1',
            fecha: new Date('2026-01-01T00:00:00Z'),
          },
        ];
      }
      return [];
    });

    await expect(
      repository.darDeBaja({
        ids: ['t1', 't2'],
        idHospital: 'h1',
        idUsuario: 'u1',
      }),
    ).resolves.toEqual({ dadosDeBaja: ['t1', 't2'], omitidos: [] });

    const cancelaciones = statements.filter(
      (sql) => sql.op === 'insert' && sql.tabla === 'estado_turno',
    );
    expect(cancelaciones).toHaveLength(1);
    expect(cancelaciones[0].valores).toMatchObject({
      idTurno: 't2',
      estado: 'cancelado',
      idUsuario: 'u1',
    });
    expect(
      statements.filter((sql) => sql.op === 'update' && sql.tabla === 'turno'),
    ).toHaveLength(2);
  });

  it('omite los turnos que ya empezaron a atenderse', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        return [{ id: 't1', idHospital: 'h1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'estado_turno') {
        return [
          {
            numero: 4,
            estado: 'atendido',
            idUsuario: 'u1',
            idPaciente: 'p1',
            fecha: new Date('2026-01-01T00:00:00Z'),
          },
        ];
      }
      return [];
    });

    await expect(
      repository.darDeBaja({
        ids: ['t1'],
        idHospital: 'h1',
        idUsuario: 'u1',
      }),
    ).resolves.toEqual({
      dadosDeBaja: [],
      omitidos: [{ idTurno: 't1', motivo: 'estado_no_habilitado' }],
    });

    expect(statements.some((sql) => sql.op === 'update')).toBe(false);
  });
});

describe('createTurnoRepository.publicarTurnos', () => {
  it('publica solo los inactivos y omite el resto', async () => {
    const estados: Record<string, string | undefined> = {
      t1: 'inactivo',
      t2: 'solicitado',
      t3: undefined,
    };
    let turnoSelects = 0;
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        turnoSelects += 1;
        return [{ id: `t${turnoSelects}`, idHospital: 'h1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'estado_turno') {
        const estado = estados[`t${turnoSelects}`];
        return estado
          ? [
              {
                numero: 1,
                estado,
                idUsuario: null,
                idPaciente: null,
                fecha: new Date('2026-01-01T00:00:00Z'),
              },
            ]
          : [];
      }
      return [];
    });

    await expect(
      repository.publicarTurnos({
        ids: ['t1', 't2', 't3'],
        idHospital: 'h1',
        idUsuario: 'u1',
      }),
    ).resolves.toEqual({
      publicados: ['t1'],
      omitidos: [
        { idTurno: 't2', motivo: 'estado_no_habilitado' },
        { idTurno: 't3', motivo: 'estado_no_habilitado' },
      ],
    });

    const publicaciones = statements.filter(
      (sql) => sql.op === 'insert' && sql.tabla === 'estado_turno',
    );
    expect(publicaciones).toHaveLength(1);
    expect(publicaciones[0].valores).toEqual({
      idTurno: 't1',
      idUsuario: 'u1',
      idPaciente: null,
      estado: 'disponible',
    });
  });

  it('omite un turno que no pertenece al hospital', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        return [{ id: 't1', idHospital: 'h2' }];
      }
      return [];
    });

    await expect(
      repository.publicarTurnos({
        ids: ['t1'],
        idHospital: 'h1',
        idUsuario: 'u1',
      }),
    ).resolves.toEqual({
      publicados: [],
      omitidos: [{ idTurno: 't1', motivo: 'no_encontrado' }],
    });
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
  it('devuelve el detalle del turno', async () => {
    const detalle = {
      id: 't1',
      idHospital: 'h1',
      idPersona: 'med1',
      idEspecialidad: 'e1',
      idConsultorio: 'c1',
      fecha: '2099-03-10',
      horaInicio: '09:00',
      horaFin: '10:00',
    };
    const { repository } = repoCon(() => [detalle]);

    await expect(repository.obtenerTurno('t1')).resolves.toEqual(detalle);
  });

  it('devuelve undefined si no existe', async () => {
    const { repository } = repoCon(() => []);

    await expect(repository.obtenerTurno('t1')).resolves.toBeUndefined();
  });
});

describe('createTurnoRepository.medicoHabilitado', () => {
  it('consulta la asignacion activa de la especialidad', async () => {
    const { repository, statements } = repoCon(() => [{ uno: 1 }]);

    await expect(repository.medicoHabilitado('med1', 'e1')).resolves.toBe(true);
    expect(statements[0].tabla).toBe('medico_especialidad');
    expect(statements[0].limit).toBe(1);
  });

  it('devuelve false si no hay asignacion', async () => {
    const { repository } = repoCon(() => []);

    await expect(repository.medicoHabilitado('med1', 'e1')).resolves.toBe(
      false,
    );
  });
});

describe('createTurnoRepository.consultorioPerteneceA', () => {
  it('verifica hospital y vigencia del consultorio', async () => {
    const { repository, statements } = repoCon(() => [{ uno: 1 }]);

    await expect(repository.consultorioPerteneceA('c1', 'h1')).resolves.toBe(
      true,
    );
    expect(statements[0].tabla).toBe('consultorio');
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

describe('createTurnoRepository.asignarTurno', () => {
  const ASIGNAR = {
    idTurno: 't1',
    idHospital: 'h1',
    idPaciente: 'p1',
    idUsuario: 'u1',
  };
  const ESTADO_DISPONIBLE = {
    numero: 1,
    estado: 'disponible',
    idUsuario: null,
    idPaciente: null,
    fecha: new Date('2026-01-01T00:00:00Z'),
  };

  it('inserta el estado solicitado con el paciente', async () => {
    const { repository, statements } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        return [{ id: 't1', idHospital: 'h1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'paciente') {
        return [{ id: 'p1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'estado_turno') {
        return [ESTADO_DISPONIBLE];
      }
      if (sql.op === 'insert' && sql.tabla === 'estado_turno') {
        return [
          {
            numero: 2,
            estado: 'solicitado',
            idUsuario: 'u1',
            idPaciente: 'p1',
            fecha: new Date('2026-01-02T00:00:00Z'),
          },
        ];
      }
      return [];
    });

    await expect(repository.asignarTurno(ASIGNAR)).resolves.toMatchObject({
      asignado: true,
      estado: { estado: 'solicitado', idPaciente: 'p1' },
    });

    // La transaccion bloquea el turno antes de mirar su estado.
    const bloqueo = statements.find(
      (sql) => sql.op === 'select' && sql.tabla === 'turno',
    );
    expect(bloqueo?.limit).toBe(1);

    const insercion = statements.find(
      (sql) => sql.op === 'insert' && sql.tabla === 'estado_turno',
    );
    expect(insercion?.valores).toMatchObject({
      idTurno: 't1',
      estado: 'solicitado',
      idPaciente: 'p1',
    });
  });

  it('devuelve no_encontrado si el turno no es del hospital', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        return [{ id: 't1', idHospital: 'otro' }];
      }
      return [];
    });

    await expect(repository.asignarTurno(ASIGNAR)).resolves.toEqual({
      asignado: false,
      motivo: 'no_encontrado',
    });
  });

  it('devuelve paciente_invalido si el paciente no esta activo', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        return [{ id: 't1', idHospital: 'h1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'paciente') {
        return [];
      }
      return [];
    });

    await expect(repository.asignarTurno(ASIGNAR)).resolves.toEqual({
      asignado: false,
      motivo: 'paciente_invalido',
    });
  });

  it('devuelve estado_no_habilitado si el turno ya no esta disponible', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'turno') {
        return [{ id: 't1', idHospital: 'h1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'paciente') {
        return [{ id: 'p1' }];
      }
      if (sql.op === 'select' && sql.tabla === 'estado_turno') {
        return [{ ...ESTADO_DISPONIBLE, estado: 'solicitado' }];
      }
      return [];
    });

    await expect(repository.asignarTurno(ASIGNAR)).resolves.toEqual({
      asignado: false,
      motivo: 'estado_no_habilitado',
    });
  });
});

describe('createTurnoRepository.pacienteExiste', () => {
  it('devuelve true si el paciente activo existe', async () => {
    const { repository, statements } = repoCon(() => [{ uno: 1 }]);

    await expect(repository.pacienteExiste('p1')).resolves.toBe(true);
    expect(statements[0].tabla).toBe('paciente');
  });

  it('devuelve false si no hay fila', async () => {
    const { repository } = repoCon(() => []);

    await expect(repository.pacienteExiste('p1')).resolves.toBe(false);
  });
});

describe('createTurnoRepository.obtenerMinutosTolerancia', () => {
  it('devuelve los minutos configurados', async () => {
    const { repository, statements } = repoCon(() => [{ minutos: 10 }]);

    await expect(repository.obtenerMinutosTolerancia('h1')).resolves.toBe(10);
    expect(statements[0].tabla).toBe('hospital');
    expect(statements[0].limit).toBe(1);
  });

  it('devuelve 0 si el hospital no tiene configuracion', async () => {
    const { repository } = repoCon(() => [{ minutos: null }]);

    await expect(repository.obtenerMinutosTolerancia('h1')).resolves.toBe(0);
  });
});

describe('createTurnoRepository.listarVisitas', () => {
  it('filtra por paciente y une turno, medico y especialidad', async () => {
    const visitas = [
      {
        id: 'v1',
        idPaciente: 'p1',
        idTurno: 't1',
        numeroEstadoTurno: 4,
        observacion: null,
        diagnostico: 'ok',
        fechaAlta: new Date('2026-01-01T00:00:00Z'),
        fecha: '2099-03-10',
        horaInicio: '09:00',
        horaFin: '10:00',
        medicoNombre: 'Ana',
        medicoApellido: 'Pérez',
        especialidadNombre: 'Clínica',
      },
    ];
    const { repository, statements } = repoCon(() => visitas);

    await expect(
      repository.listarVisitas({ idPaciente: 'p1', limite: 100 }),
    ).resolves.toEqual(visitas);

    expect(statements[0].tabla).toBe('visita');
  });
});
