import { describe, expect, it } from 'vitest';

import type { Executor } from '../src/db.js';
import {
  enfermero,
  farmaceuta,
  medico,
  medicoEspecialidad,
  persona,
  profesional,
} from '../src/db/schema/index.js';
import { createProfesionalRepository } from '../src/modules/profesional/profesional.repository.js';

type Statement = {
  op: 'select' | 'insert' | 'update';
  tabla: string;
  joins?: string[];
  limit?: number;
  valores?: unknown;
  onConflict?: boolean;
};

const TABLAS: Record<string, unknown> = {
  profesional,
  medico,
  enfermero,
  farmaceuta,
  persona,
  medico_especialidad: medicoEspecialidad,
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

/**
 * Executor falso que registra cada sentencia awaitada. Los eslabones de la
 * cadena se reconstruyen con la misma forma que usa drizzle: cualquier etapa
 * devuelve otro builder awaitable, y el await es lo que cierra la sentencia.
 */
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
          // Distingue la pagina de su `count`: la consulta de total no pagina.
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
  return {
    statements,
    repository: createProfesionalRepository(executor),
  };
}

function insertsDe(statements: Statement[], tabla: string): Statement[] {
  return statements.filter((sql) => sql.op === 'insert' && sql.tabla === tabla);
}

const esSeleccionDeProfesional = (sql: Statement) =>
  sql.op === 'select' && sql.tabla === 'profesional' && !sql.joins;

const esPaginaDeProfesionales = (sql: Statement) =>
  sql.op === 'select' &&
  sql.tabla === 'profesional' &&
  sql.joins?.includes('persona') &&
  sql.limit !== undefined;

describe('createProfesionalRepository.registrarSubtipo', () => {
  it('inserta profesional antes que el subtipo', async () => {
    const { repository, statements } = repoCon(() => []);

    await repository.registrarSubtipo('medico', {
      idPersona: 'p1',
      numeroMatricula: 'M-1',
      idEspecialidades: ['e1'],
    });

    const orden = statements
      .filter((sql) => sql.op === 'insert')
      .map((sql) => sql.tabla);

    expect(orden).toEqual(['profesional', 'medico', 'medico_especialidad']);
  });

  it('no reinserta profesional si ya existe', async () => {
    const { repository, statements } = repoCon((sql) =>
      esSeleccionDeProfesional(sql) ? [{ uno: 1 }] : [],
    );

    await repository.registrarSubtipo('medico', {
      idPersona: 'p1',
      numeroMatricula: 'M-1',
    });

    expect(insertsDe(statements, 'profesional')).toHaveLength(0);
    expect(insertsDe(statements, 'medico')).toHaveLength(1);
  });

  it('tolera la carrera entre el SELECT y el INSERT de profesional', async () => {
    const { repository, statements } = repoCon(() => []);

    await repository.registrarSubtipo('medico', {
      idPersona: 'p1',
      numeroMatricula: 'M-1',
    });

    expect(insertsDe(statements, 'profesional')[0].onConflict).toBe(true);
  });

  it('inserta la matricula en la tabla del subtipo', async () => {
    const { repository, statements } = repoCon(() => []);

    await repository.registrarSubtipo('enfermero', {
      idPersona: 'p1',
      numeroMatricula: 'E-1',
    });

    expect(insertsDe(statements, 'enfermero')).toEqual([
      {
        op: 'insert',
        tabla: 'enfermero',
        valores: { idPersona: 'p1', numeroMatricula: 'E-1' },
      },
    ]);
  });

  it('no inserta especialidades para subtipos que no las soportan', async () => {
    const { repository, statements } = repoCon(() => []);

    await repository.registrarSubtipo('farmaceuta', {
      idPersona: 'p1',
      numeroMatricula: 'F-1',
      idEspecialidades: ['e1'],
    });

    expect(insertsDe(statements, 'medico_especialidad')).toHaveLength(0);
  });
});

describe('createProfesionalRepository.asignarEspecialidad', () => {
  it('reactiva una fila dada de baja', async () => {
    const { repository, statements } = repoCon((sql) =>
      sql.op === 'select' && sql.tabla === 'medico_especialidad'
        ? [{ id: 'me1', fechaBaja: new Date() }]
        : [],
    );

    await expect(
      repository.asignarEspecialidad({
        idPersona: 'p1',
        idEspecialidad: 'e1',
      }),
    ).resolves.toBe('reactivada');

    expect(
      statements.some(
        (sql) => sql.op === 'update' && sql.tabla === 'medico_especialidad',
      ),
    ).toBe(true);
    expect(insertsDe(statements, 'medico_especialidad')).toHaveLength(0);
  });

  it('inserta si la pareja no existe', async () => {
    const { repository, statements } = repoCon(() => []);

    await expect(
      repository.asignarEspecialidad({
        idPersona: 'p1',
        idEspecialidad: 'e1',
      }),
    ).resolves.toBe('insertada');

    expect(insertsDe(statements, 'medico_especialidad')).toHaveLength(1);
  });

  it('no toca nada si ya estaba activa', async () => {
    const { repository, statements } = repoCon((sql) =>
      sql.op === 'select' && sql.tabla === 'medico_especialidad'
        ? [{ id: 'me1', fechaBaja: null }]
        : [],
    );

    await expect(
      repository.asignarEspecialidad({
        idPersona: 'p1',
        idEspecialidad: 'e1',
      }),
    ).resolves.toBe('ya_asignada');

    expect(insertsDe(statements, 'medico_especialidad')).toHaveLength(0);
    expect(
      statements.some(
        (sql) => sql.op === 'update' && sql.tabla === 'medico_especialidad',
      ),
    ).toBe(false);
  });
});

describe('createProfesionalRepository.listar', () => {
  it('agrupa las especialidades por persona y devuelve el total', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.op === 'select' && sql.tabla === 'medico_especialidad') {
        return [
          { idPersona: 'p1', idEspecialidad: 'e1' },
          { idPersona: 'p1', idEspecialidad: 'e2' },
        ];
      }
      if (esPaginaDeProfesionales(sql)) {
        return [
          {
            idPersona: 'p1',
            nombre: 'Ana',
            apellido: 'Perez',
            comoMedico: 'p1',
            comoEnfermero: null,
            comoFarmaceuta: null,
          },
        ];
      }
      return [{ total: 1 }];
    });

    await expect(
      repository.listar({ soloActivos: true, limit: 20, offset: 0 }),
    ).resolves.toEqual({
      filas: [
        {
          idPersona: 'p1',
          nombre: 'Ana',
          apellido: 'Perez',
          tipo: 'medico',
          especialidadIds: ['e1', 'e2'],
        },
      ],
      total: 1,
    });
  });

  it('devuelve especialidadIds vacio y el subtipo cuando no hay asignaciones', async () => {
    const { repository } = repoCon((sql) => {
      if (esPaginaDeProfesionales(sql)) {
        return [
          {
            idPersona: 'p1',
            nombre: 'Ana',
            apellido: 'Perez',
            comoMedico: null,
            comoEnfermero: null,
            comoFarmaceuta: 'p1',
          },
        ];
      }
      return [{ total: 1 }];
    });

    const resultado = await repository.listar({
      soloActivos: true,
      limit: 20,
      offset: 0,
    });

    expect(resultado.filas[0].especialidadIds).toEqual([]);
    expect(resultado.filas[0].tipo).toBe('farmaceuta');
  });

  it('resuelve cada subtipo y null para un profesional sin subtipo', async () => {
    const { repository } = repoCon((sql) => {
      if (esPaginaDeProfesionales(sql)) {
        return [
          {
            idPersona: 'p1',
            nombre: 'Ana',
            apellido: 'Perez',
            comoMedico: 'p1',
            comoEnfermero: null,
            comoFarmaceuta: null,
          },
          {
            idPersona: 'p2',
            nombre: 'Luis',
            apellido: 'Perez',
            comoMedico: null,
            comoEnfermero: 'p2',
            comoFarmaceuta: null,
          },
          {
            idPersona: 'p3',
            nombre: 'Marta',
            apellido: 'Sosa',
            comoMedico: null,
            comoEnfermero: null,
            comoFarmaceuta: null,
          },
        ];
      }
      return [{ total: 3 }];
    });

    const { filas } = await repository.listar({
      soloActivos: true,
      limit: 20,
      offset: 0,
    });

    expect(filas.map((f) => f.tipo)).toEqual(['medico', 'enfermero', null]);
  });

  it('el count no se multiplica por los subtipos', async () => {
    const { repository } = repoCon((sql) =>
      esPaginaDeProfesionales(sql)
        ? [
            {
              idPersona: 'p1',
              nombre: 'Ana',
              apellido: 'Perez',
              comoMedico: 'p1',
              comoEnfermero: 'p1',
              comoFarmaceuta: null,
            },
          ]
        : [{ total: 1 }],
    );

    const resultado = await repository.listar({
      soloActivos: true,
      limit: 20,
      offset: 0,
    });

    // Medico y enfermero a la vez: el count sigue siendo 1.
    expect(resultado.total).toBe(1);
    // Con dos subtipos, la precedencia del tipo es medico.
    expect(resultado.filas[0].tipo).toBe('medico');
  });
});

describe('createProfesionalRepository.yaEsProfesional', () => {
  it('devuelve true si hay fila activa', async () => {
    const { repository } = repoCon(() => [{ uno: 1 }]);
    await expect(repository.yaEsProfesional('p1')).resolves.toBe(true);
  });

  it('devuelve false si no hay fila', async () => {
    const { repository } = repoCon(() => []);
    await expect(repository.yaEsProfesional('p1')).resolves.toBe(false);
  });
});

describe('createProfesionalRepository.listarMatriculas', () => {
  it('devuelve solo las matrículas activas presentes', async () => {
    const { repository, statements } = repoCon(() => [
      { medico: 'MAT-MED-1', enfermero: null, farmaceuta: 'MAT-FAR-1' },
    ]);

    await expect(repository.listarMatriculas('p1')).resolves.toEqual([
      { subtipo: 'medico', numeroMatricula: 'MAT-MED-1' },
      { subtipo: 'farmaceuta', numeroMatricula: 'MAT-FAR-1' },
    ]);

    const consulta = statements.find((sql) => sql.joins?.length === 3);
    expect(consulta?.tabla).toBe('profesional');
    expect(consulta?.joins).toEqual(['medico', 'enfermero', 'farmaceuta']);
    expect(consulta?.limit).toBe(1);
  });

  it('devuelve [] si la persona no tiene ficha de profesional', async () => {
    const { repository } = repoCon(() => []);

    await expect(repository.listarMatriculas('p1')).resolves.toEqual([]);
  });
});

describe('createProfesionalRepository otras consultas', () => {
  it('crearEspecialidad devuelve el id generado', async () => {
    const { repository } = repoCon(() => [{ id: 'e1' }]);
    await expect(
      repository.crearEspecialidad({ nombre: 'Cardiologia' }),
    ).resolves.toEqual({ id: 'e1' });
  });

  it('listarEspecialidades devuelve id y nombre', async () => {
    const { repository } = repoCon(() => [{ id: 'e1', nombre: 'Cardiologia' }]);
    await expect(repository.listarEspecialidades()).resolves.toEqual([
      { id: 'e1', nombre: 'Cardiologia' },
    ]);
  });
});
