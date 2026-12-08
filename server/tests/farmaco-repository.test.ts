import { describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/pg-proxy';

import type { Executor } from '../src/db.js';
import {
  condicion,
  contraindicadoCon,
  contraindicadoEn,
  excipiente,
  farmaco,
  farmacoEX,
  farmacoPA,
  principioActivo,
} from '../src/db/schema/index.js';
import {
  createFarmacoRepository,
  type TransactionRunner,
} from '../src/modules/farmaco/farmaco.repository.js';

type Statement = {
  op: 'select' | 'insert';
  tabla: string;
  joins: string[];
  limit?: number;
  offset?: number;
  valores?: unknown;
};

const TABLAS: Record<string, unknown> = {
  farmaco,
  farmaco_pa: farmacoPA,
  farmaco_ex: farmacoEX,
  contraindicado_en: contraindicadoEn,
  contraindicado_con: contraindicadoCon,
  principio_activo: principioActivo,
  excipiente,
  condicion,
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
        const siguiente: Statement = { ...sql, joins: [...sql.joins] };
        if (etapa === 'from') {
          siguiente.tabla = nombreDe(args[0]);
        }
        if (etapa === 'innerJoin' || etapa === 'leftJoin') {
          siguiente.joins.push(nombreDe(args[0]));
        }
        if (etapa === 'values' || etapa === 'set') {
          siguiente.valores = args[0];
        }
        if (etapa === 'limit') {
          siguiente.limit = args[0] as number;
        }
        if (etapa === 'offset') {
          siguiente.offset = args[0] as number;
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
    select: () => crearBuilder({ op: 'select', tabla: 'sin-tabla', joins: [] }),
    insert: (tabla: unknown) =>
      crearBuilder({ op: 'insert', tabla: nombreDe(tabla), joins: [] }),
  } as unknown as Executor;

  return { executor, statements };
}

function repoCon(responder: (sql: Statement) => unknown) {
  const { executor, statements } = crearExecutor(responder);
  const transaction: TransactionRunner = (fn) => fn(executor);
  return {
    statements,
    repository: createFarmacoRepository(executor, transaction),
  };
}

const FARMACO = '33333333-3333-4333-8333-333333333333';
const PA = '44444444-4444-4444-8444-444444444444';
const EX = '55555555-5555-4555-8555-555555555555';
const CONDICION = '66666666-6666-4666-8666-666666666666';
const RELACIONADO = '77777777-7777-4777-8777-777777777777';

const CREAR = {
  nombreComercial: 'Paracetamol 500 mg',
  gtin: '77900000000001',
  descripcion: null,
  presentacion: null,
  cantidad: 500,
  unidad: 'mg',
  laboratorio: null,
  principiosActivos: [{ idPrincipioActivo: PA, cantidad: 500, unidad: 'mg' }],
  excipientes: [
    { idExcipiente: EX, cantidad: null, unidad: null, funcion: null },
  ],
  contraindicadoEn: [CONDICION],
  contraindicadoCon: [RELACIONADO],
};

const esFarmacoNuevo = (sql: Statement) =>
  sql.op === 'insert' && sql.tabla === 'farmaco';

describe('createFarmacoRepository.crear', () => {
  it('inserta las cinco tablas en una transaccion', async () => {
    const { repository, statements } = repoCon((sql) =>
      esFarmacoNuevo(sql) ? [{ id: FARMACO }] : [],
    );

    await expect(repository.crear(CREAR)).resolves.toEqual({ id: FARMACO });

    expect(statements.map((sql) => sql.tabla)).toEqual([
      'farmaco',
      'farmaco_pa',
      'farmaco_ex',
      'contraindicado_en',
      'contraindicado_con',
    ]);
    expect(statements.every((sql) => sql.op === 'insert')).toBe(true);
  });

  it('guarda la contraindicacion en el sentido farmaco -> relacionado', async () => {
    // `contraindicado_con` guarda la pareja en el sentido en que se declaro:
    // el farmaco nuevo en `id_farmaco`, el relacionado en la segunda columna.
    const { repository, statements } = repoCon((sql) =>
      esFarmacoNuevo(sql) ? [{ id: FARMACO }] : [],
    );

    await repository.crear(CREAR);

    const contraindicadoCon = statements.find(
      (sql) => sql.tabla === 'contraindicado_con',
    );
    expect(contraindicadoCon?.valores).toEqual([
      { idFarmaco: FARMACO, idFarmacoRelacionado: RELACIONADO },
    ]);
  });

  it('propaga el id del farmaco nuevo a cada tabla hija', async () => {
    const { repository, statements } = repoCon((sql) =>
      esFarmacoNuevo(sql) ? [{ id: FARMACO }] : [],
    );

    await repository.crear(CREAR);

    // El `farmaco` se inserta con un objeto (no un array) y no lleva `id_farmaco`.
    const hijas = statements.filter((sql) => sql.tabla !== 'farmaco');
    expect(hijas).toHaveLength(4);
    for (const sql of hijas) {
      const valores = sql.valores as { idFarmaco?: string }[];
      expect(Array.isArray(valores)).toBe(true);
      expect(valores.every((fila) => fila.idFarmaco === FARMACO)).toBe(true);
    }
  });

  it('no escribe las tablas sin elementos', async () => {
    // `values([])` no es un insert valido, asi que una composicion vacia no
    // genera sentencia.
    const { repository, statements } = repoCon((sql) =>
      esFarmacoNuevo(sql) ? [{ id: FARMACO }] : [],
    );

    await repository.crear({
      ...CREAR,
      principiosActivos: [],
      excipientes: [],
      contraindicadoEn: [],
      contraindicadoCon: [],
    });

    expect(statements.map((sql) => sql.tabla)).toEqual(['farmaco']);
  });

  it('agrupa cada tabla en un unico insert multi-fila', async () => {
    const { repository, statements } = repoCon((sql) =>
      esFarmacoNuevo(sql) ? [{ id: FARMACO }] : [],
    );

    await repository.crear({
      ...CREAR,
      principiosActivos: [
        { idPrincipioActivo: PA, cantidad: null, unidad: null },
        { idPrincipioActivo: RELACIONADO, cantidad: null, unidad: null },
      ],
    });

    const pa = statements.find((sql) => sql.tabla === 'farmaco_pa');
    expect(pa?.valores).toHaveLength(2);
  });
});

describe('createFarmacoRepository.buscarPorTexto', () => {
  it('trae filas y total', async () => {
    const filas = [
      {
        id: FARMACO,
        nombreComercial: 'Paracetamol 500 mg',
        descripcion: null,
        presentacion: null,
        cantidad: 500,
        unidad: 'mg',
        laboratorio: null,
        fechaAlta: new Date('2026-01-01T00:00:00Z'),
      },
    ];
    const { repository } = repoCon((sql) =>
      sql.limit === undefined ? [{ total: 1 }] : filas,
    );

    const resultado = await repository.buscarPorTexto('para', 20, 0);

    expect(resultado.filas).toEqual(filas);
    expect(resultado.total).toBe(1);
  });

  it('aplica el limite y el offset a las filas pero no al conteo', async () => {
    // El conteo no lleva `limit`; por ahi se distinguen las dos consultas.
    const { repository, statements } = repoCon((sql) =>
      sql.limit === undefined ? [{ total: 0 }] : [],
    );

    await repository.buscarPorTexto('x', 7, 14);

    const conLimite = statements.filter((sql) => sql.limit !== undefined);
    expect(conLimite).toHaveLength(1);
    expect(conLimite[0].limit).toBe(7);
    expect(conLimite[0].offset).toBe(14);
  });

  // A partir de aca el executor fake no alcanza: el `where` no es
  // inspeccionable desde el builder. Se usa un driver real de drizzle que solo
  // captura el SQL y devuelve filas vacias.
  describe('con SQL real', () => {
    async function buscarCon(termino: string) {
      const sqls: { sql: string; params: unknown[] }[] = [];
      const db = drizzle(async (sql: string, params: unknown[]) => {
        sqls.push({ sql, params });
        return { rows: [{ total: 0 }] };
      });
      const repository = createFarmacoRepository(
        db as unknown as Executor,
        (fn) => fn(db as unknown as Executor),
      );

      await repository.buscarPorTexto(termino, 20, 0);
      return sqls;
    }

    it('filtra por fecha_baja is null', async () => {
      const sqls = await buscarCon('para');

      for (const { sql } of sqls) {
        expect(sql).toContain('"farmaco"."fecha_baja" is null');
      }
    });

    it('busca con ilike en nombre comercial, GTIN, descripcion y laboratorio', async () => {
      const sqls = await buscarCon('para');
      const consulta = sqls[0].sql;

      expect(consulta).toContain('"farmaco"."nombre_comercial" ilike');
      expect(consulta).toContain('"farmaco"."gtin" ilike');
      expect(consulta).toContain('"farmaco"."descripcion" ilike');
      expect(consulta).toContain('"farmaco"."laboratorio" ilike');
      // Los cuatro se unen con `or`, no con `and`: basta con que uno coincida.
      expect(consulta).toMatch(
        /"farmaco"."nombre_comercial" ilike \$\d+ or "farmaco"."gtin" ilike \$\d+ or "farmaco"."descripcion" ilike \$\d+ or "farmaco"."laboratorio" ilike \$\d+/,
      );
      // Y por dentro del `and` con `fecha_baja is null`.
      expect(consulta).toMatch(/"fecha_baja" is null and \(/);
    });

    it('escapa los comodines de LIKE del termino', async () => {
      // Sin escapar, `a_b` traeria `axb`, `a b` y `a/b`: el termino tiene que
      // ser literal.
      const sqls = await buscarCon('a_b%c');

      expect(sqls[0].params).toContain('%a\\_b\\%c%');
    });

    it('sin termino no filtra por texto y lista todo lo activo', async () => {
      const sqls = await buscarCon('');

      for (const { sql } of sqls) {
        expect(sql).toContain('"farmaco"."fecha_baja" is null');
        expect(sql).not.toContain('ilike');
      }
    });
  });
});

describe('createFarmacoRepository.buscarPorId', () => {
  it('devuelve undefined si el farmaco no esta', async () => {
    const { repository, statements } = repoCon(() => []);

    await expect(repository.buscarPorId(FARMACO)).resolves.toBeUndefined();
    // Si no hay farmaco no se consultan composicion ni contraindicaciones.
    expect(statements).toHaveLength(1);
  });

  it('arma el detalle con composicion y contraindicaciones', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.tabla === 'farmaco') {
        return [
          {
            id: FARMACO,
            nombreComercial: 'Paracetamol 500 mg',
            descripcion: null,
            presentacion: null,
            cantidad: 500,
            unidad: 'mg',
            laboratorio: null,
            fechaAlta: new Date('2026-01-01T00:00:00Z'),
          },
        ];
      }
      if (sql.tabla === 'farmaco_pa') {
        return [{ id: PA, nombre: 'Paracetamol', cantidad: 500, unidad: 'mg' }];
      }
      if (sql.tabla === 'farmaco_ex') {
        return [
          {
            id: EX,
            nombre: 'Almidon',
            cantidad: null,
            unidad: null,
            funcion: 'Vehiculo',
          },
        ];
      }
      if (sql.tabla === 'contraindicado_en') {
        return [{ idCondicion: CONDICION, nombre: 'Hepatitis' }];
      }
      if (sql.tabla === 'contraindicado_con') {
        return [
          { idFarmaco: RELACIONADO, nombreComercial: 'Ibuprofeno 400 mg' },
        ];
      }
      return [];
    });

    const detalle = await repository.buscarPorId(FARMACO);

    expect(detalle?.principiosActivos).toEqual([
      { id: PA, nombre: 'Paracetamol', cantidad: 500, unidad: 'mg' },
    ]);
    expect(detalle?.excipientes[0].funcion).toBe('Vehiculo');
    expect(detalle?.contraindicadoEn).toEqual([
      { idCondicion: CONDICION, nombre: 'Hepatitis' },
    ]);
    expect(detalle?.contraindicadoCon).toEqual([
      { idFarmaco: RELACIONADO, nombreComercial: 'Ibuprofeno 400 mg' },
    ]);
  });
});

describe('createFarmacoRepository.listarContraindicaciones', () => {
  it('devuelve condiciones y farmacos por separado', async () => {
    const { repository } = repoCon((sql) => {
      if (sql.tabla === 'contraindicado_en') {
        return [{ idCondicion: CONDICION, nombre: 'Hepatitis' }];
      }
      if (sql.tabla === 'contraindicado_con') {
        return [{ idFarmaco: RELACIONADO, nombreComercial: 'Ibuprofeno' }];
      }
      return [];
    });

    await expect(repository.listarContraindicaciones(FARMACO)).resolves.toEqual(
      {
        en: [{ idCondicion: CONDICION, nombre: 'Hepatitis' }],
        con: [{ idFarmaco: RELACIONADO, nombreComercial: 'Ibuprofeno' }],
      },
    );
  });

  it('busca la pareja en los dos sentidos de contraindicado_con', async () => {
    // La relacion es simetrica: el farmaco consultado puede estar en
    // `id_farmaco` o en `id_farmaco_relacionado`. El executor fake no expone
    // el `where`, asi que se captura el SQL real.
    const sqls: { sql: string; params: unknown[] }[] = [];
    const db = drizzle(async (sql: string, params: unknown[]) => {
      sqls.push({ sql, params });
      return { rows: [] };
    });
    const repository = createFarmacoRepository(
      db as unknown as Executor,
      (fn) => fn(db as unknown as Executor),
    );

    await repository.listarContraindicaciones(FARMACO);

    const consulta =
      sqls.find(({ sql }) => sql.includes('contraindicado_con'))?.sql ?? '';

    expect(consulta).toMatch(
      /"contraindicado_con"\."id_farmaco" = \$\d+ and "farmaco"\."id" = "contraindicado_con"\."id_farmaco_relacionado"/,
    );
    expect(consulta).toMatch(
      /"contraindicado_con"\."id_farmaco_relacionado" = \$\d+ and "farmaco"\."id" = "contraindicado_con"\."id_farmaco"/,
    );
    expect(consulta).toContain('"contraindicado_con"."fecha_baja" is null');
  });
});

describe('createFarmacoRepository.listarCondiciones', () => {
  it('lista las condiciones', async () => {
    const condiciones = [
      { id: CONDICION, nombre: 'Hepatitis', tipo: null, descripcion: null },
    ];
    const { repository, statements } = repoCon(() => condiciones);

    await expect(repository.listarCondiciones()).resolves.toEqual(condiciones);
    expect(statements[0].tabla).toBe('condicion');
  });
});
