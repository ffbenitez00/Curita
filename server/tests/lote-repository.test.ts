import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it } from 'vitest';

import type { Executor } from '../src/db.js';
import {
  createLoteRepository,
  type TransactionRunner,
} from '../src/modules/lote/lote.repository.js';

const LOTE = '33333333-3333-4333-8333-333333333333';
const RECETA = '55555555-5555-4555-8555-555555555555';
const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const FARMACO = '44444444-4444-4444-8444-444444444444';
const PACIENTE = '66666666-6666-4666-8666-666666666666';
const MEDICO = '77777777-7777-4777-8777-777777777777';
const USUARIO = '88888888-8888-4888-8888-888888888888';
const RETIRO_ID = '99999999-9999-4999-8999-999999999999';

const FECHA = new Date('2026-03-15T00:00:00Z');

type Consulta = { sql: string; params: unknown[] };

/**
 * Driver real de drizzle que solo captura el SQL y devuelve filas pinched.
 * El mapeo de `pg-proxy` es posicional: las filas van como arrays en el orden
 * de la seleccion, no como objetos. Por eso `responder` recibe el SQL de cada
 * consulta y devuelve los valores ya ordenados.
 */
function capturando(responder: (consulta: Consulta) => unknown[] = () => []) {
  const consultas: Consulta[] = [];
  const db = drizzle(async (sql: string, params: unknown[]) => {
    const consulta = { sql, params };
    consultas.push(consulta);
    return { rows: responder(consulta) };
  });
  const executor = db as unknown as Executor;
  const transaction: TransactionRunner = (fn) => fn(executor);
  return {
    consultas,
    repository: createLoteRepository(executor, transaction),
  };
}

function del(consultas: Consulta[], patron: RegExp): Consulta[] {
  return consultas.filter((c) => patron.test(c.sql));
}

function una(consultas: Consulta[], patron: RegExp): Consulta {
  const [consulta] = del(consultas, patron);
  if (!consulta) {
    throw new Error(`Ninguna consulta matchea ${patron}`);
  }
  return consulta;
}

/** `select "id", "codigo_lote", "id_hospital", "id_farmaco", "nombre_comercial", ... from "lote"`
 * en el orden de `columnasLote`. El nombre comercial llega por join con `farmaco`. */
const filaLote = [
  LOTE,
  'LOTE-001',
  HOSPITAL,
  FARMACO,
  'Amoxicilina',
  null,
  null,
  100,
  90,
] as unknown[];

/** `select "id", "fecha_vencimiento", "cantidad_disponible" from "lote"` (stock). */
const filaStock = [LOTE, 'LOTE-001', null, 40] as unknown[];

/** `select "numero", "estado", "id_usuario", "fecha_alta"`. */
const filaEstadoLote = [2, 'vencido', USUARIO, FECHA] as unknown[];

/** `select "id", "id_hospital", "id_paciente", ... from "receta"`. Las ultimas
 * cinco columnas (paciente, farmaco y hospital) llegan por joins en
 * `listarRecetas`, y `unidadesPendientes` por la expresion contra los retiros. */
const filaReceta = [
  RECETA,
  HOSPITAL,
  PACIENTE,
  MEDICO,
  FARMACO,
  30,
  '1 cada 8 h',
  null,
  // `receta.fecha_vencimiento` es `date`: drizzle espera un Date aca.
  FECHA,
  // `receta.fecha_alta` es `timestamptz`.
  FECHA,
  'María',
  'González',
  'Amoxicilina',
  'Hospital Central',
  // `unidadesPendientes`: 30 - 5 retirados.
  25,
] as unknown[];

/** Estado del listado: `idReceta`, numero, estado, autor, fecha y nombre. */
const filaEstadoReceta = [
  RECETA,
  1,
  'consumida',
  USUARIO,
  FECHA,
  'Ana',
  'Pérez',
] as unknown[];

/** Estado del historial: numero, estado, autor, nombre y fecha. */
const filaHistorialReceta = [
  1,
  'consumida',
  USUARIO,
  'Ana',
  'Pérez',
  FECHA,
] as unknown[];

const CREAR_LOTE = {
  idHospital: HOSPITAL,
  codigoLote: 'LOTE-001',
  idFarmaco: FARMACO,
  fechaFabricacion: new Date('2026-01-01T00:00:00Z'),
  fechaVencimiento: new Date('2027-01-01T00:00:00Z'),
  cantidad: 100,
};

const CREAR_RECETA = {
  idHospital: HOSPITAL,
  idPaciente: PACIENTE,
  idPersona: MEDICO,
  idFarmaco: FARMACO,
  unidades: 30,
  dosis: '1 cada 8 h',
  descripcion: null,
  fechaVencimiento: '2026-12-31',
};

describe('createLoteRepository.crear', () => {
  it('deja el lote disponible en su totalidad', async () => {
    // `cantidad_disponible` es NOT NULL y arranca en 0: si `crear` no la
    // setea, el lote nace con stock cero y no se puede dispensar.
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('returning') ? [[LOTE]] : [],
    );

    await expect(repository.crear(CREAR_LOTE)).resolves.toEqual({ id: LOTE });

    const insercion = una(consultas, /insert into "lote"/);
    expect(insercion.params).toContain(HOSPITAL);
    expect(insercion.params).toContain(FARMACO);
    // `cantidad` y `cantidad_disponible`, los dos en 100.
    expect(insercion.params.filter((p) => p === 100)).toHaveLength(2);
  });

  it('inserta el estado inicial disponible sin autor', async () => {
    // `id_usuario` es nullable a proposito: el alta automatica no tiene autor.
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('returning') ? [[LOTE]] : [],
    );

    await repository.crear(CREAR_LOTE);

    const estado = una(consultas, /insert into "estado_lote"/);
    expect(estado.params).toEqual([LOTE, null, 'disponible']);
  });
});

describe('createLoteRepository.descontar', () => {
  it('mete el stock en el WHERE y no solo en el SET', async () => {
    // Leer el stock antes y descontar despues deja pasar dos retiros
    // concurrentes que los dos creian tener unidades: el guard tiene que ir en
    // la misma sentencia que el descuento.
    const { consultas, repository } = capturando();

    await repository.descontar({ idLote: LOTE, cantidad: 7 });

    const update = una(consultas, /update "lote"/);
    expect(update.sql).toContain('"cantidad_disponible" >= $3');
    expect(update.sql).toContain('"fecha_baja" is null');
    // El SET resta, el WHERE exige tener para restar.
    expect(update.sql).toContain('"cantidad_disponible" - $1');
  });

  it('devuelve descontado en false cuando el UPDATE no toca filas', async () => {
    const { repository } = capturando();

    await expect(
      repository.descontar({ idLote: LOTE, cantidad: 7 }),
    ).resolves.toEqual({ descontado: false, cantidadDisponible: null });
  });

  it('devuelve el stock restante cuando el UPDATE si toca una fila', async () => {
    const { repository } = capturando(() => [[3]]);

    await expect(
      repository.descontar({ idLote: LOTE, cantidad: 7 }),
    ).resolves.toEqual({ descontado: true, cantidadDisponible: 3 });
  });
});

describe('createLoteRepository.crearReceta', () => {
  it('inserta la receta y su estado disponible en una transaccion', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('returning') ? [[RECETA]] : [],
    );

    await expect(repository.crearReceta(CREAR_RECETA)).resolves.toEqual({
      id: RECETA,
    });

    expect(consultas).toHaveLength(2);
    expect(consultas[0].sql).toContain('insert into "receta"');
    expect(consultas[1].sql).toContain('insert into "estado_receta"');
    expect(consultas[1].params).toEqual([RECETA, null, 'disponible']);
  });

  it('manda fecha_vencimiento como AAAA-MM-DD', async () => {
    // `receta.fecha_vencimiento` es `date` y `lote.fecha_vencimiento` es
    // `timestamptz`: la misma palabra, dos tipos distintos.
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('returning') ? [[RECETA]] : [],
    );

    await repository.crearReceta(CREAR_RECETA);

    expect(una(consultas, /insert into "receta"/).params).toContain(
      '2026-12-31',
    );
  });
});

describe('createLoteRepository.listar', () => {
  it('acota por hospital y descarta los lotes con fecha_baja', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listar({
      idHospital: HOSPITAL,
      idFarmaco: FARMACO,
      limit: 20,
      offset: 0,
    });

    const consulta = una(consultas, /from "lote".*order by/);
    expect(consulta.sql).toContain('"lote"."fecha_baja" is null');
    expect(consulta.params).toEqual([HOSPITAL, FARMACO, 20]);
    expect(una(consultas, /select count\(\*\) from "lote"/).params).toEqual([
      HOSPITAL,
      FARMACO,
    ]);
  });

  it('trae el nombre del farmaco por join con farmaco', async () => {
    const { consultas, repository } = capturando((c) => {
      if (c.sql.includes('select count(*)')) return [[1]];
      if (c.sql.includes('from "lote"')) return [filaLote];
      return [[LOTE, 1, 'disponible', null, FECHA]];
    });

    const resultado = await repository.listar({
      idHospital: HOSPITAL,
      limit: 20,
      offset: 0,
    });

    // El nombre viaja en el `select` (alias `farmacoNombre`) y no se resuelve
    // en el cliente. El join por sí solo no alcanza: si la columna no está en
    // la selección, la fila llega sin nombre.
    const consulta = una(consultas, /from "lote".*join/).sql;
    expect(consulta).toContain('"farmaco"."nombre_comercial"');
    expect(consulta).toContain('"farmaco"');
    expect(resultado.filas[0]).toMatchObject({
      idFarmaco: FARMACO,
      farmacoNombre: 'Amoxicilina',
    });
  });

  it('no consulta los estados si la pagina viene vacia', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listar({ idHospital: HOSPITAL, limit: 20, offset: 0 });

    expect(del(consultas, /from "estado_lote"/)).toHaveLength(0);
  });

  it('trae el estado vigente de cada lote de la pagina', async () => {
    const { consultas, repository } = capturando((c) => {
      if (c.sql.includes('select count(*)')) return [[1]];
      if (c.sql.includes('from "lote"')) return [filaLote];
      return [[LOTE, 2, 'vencido', USUARIO, FECHA]];
    });

    const resultado = await repository.listar({
      idHospital: HOSPITAL,
      limit: 20,
      offset: 0,
    });

    // Descendente para que la primera fila de cada lote sea la vigente.
    expect(una(consultas, /from "estado_lote"/).sql).toMatch(
      /order by .* desc/,
    );
    expect(resultado.total).toBe(1);
    expect(resultado.filas[0]).toMatchObject({
      id: LOTE,
      idHospital: HOSPITAL,
      cantidadDisponible: 90,
      estado: 'vencido',
    });
  });

  it('deja el estado en null si el lote no tiene ninguno', async () => {
    const { repository } = capturando((c) => {
      if (c.sql.includes('select count(*)')) return [[1]];
      if (c.sql.includes('from "lote"')) return [filaLote];
      return [];
    });

    const resultado = await repository.listar({
      idHospital: HOSPITAL,
      limit: 20,
      offset: 0,
    });

    expect(resultado.filas[0]?.estado).toBeNull();
  });

  it('aplica el orden pedido con NULLS LAST y desempate por id', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listar({
      idHospital: HOSPITAL,
      orden: 'vencimiento',
      direccion: 'desc',
      limit: 20,
      offset: 0,
    });

    const consulta = una(consultas, /from "lote".*order by/);
    expect(consulta.sql).toMatch(
      /"lote"\."fecha_vencimiento" desc NULLS LAST/i,
    );
    expect(consulta.sql).toMatch(/"lote"\."id" asc NULLS LAST/i);
  });

  it('ordena por el estado vigente con una subconsulta', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listar({
      idHospital: HOSPITAL,
      orden: 'estado',
      direccion: 'asc',
      limit: 20,
      offset: 0,
    });

    const consulta = una(consultas, /from "lote".*order by/);
    expect(consulta.sql).toMatch(/from estado_lote e/i);
    expect(consulta.sql).toMatch(/"lote"\."id" asc NULLS LAST/i);
  });
});

describe('createLoteRepository.listarStock', () => {
  it('acota por hospital y farmaco, y pide saldo mayor a cero', async () => {
    const { consultas, repository } = capturando((c) => {
      if (c.sql.includes('from "lote"')) return [filaStock];
      if (c.sql.includes('from "estado_lote"'))
        return [[LOTE, 1, 'disponible', null, FECHA]];
      return [];
    });

    const resultado = await repository.listarStock({
      idHospital: HOSPITAL,
      idFarmaco: FARMACO,
    });

    const consulta = una(consultas, /from "lote".*order by/);
    expect(consulta.sql).toContain('"lote"."fecha_baja" is null');
    expect(consulta.sql).toContain('"lote"."cantidad_disponible" > $');
    expect(consulta.params.slice(0, 3)).toEqual([HOSPITAL, FARMACO, 0]);
    expect(consulta.params[3]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(resultado.lotes).toEqual([
      {
        id: LOTE,
        codigoLote: 'LOTE-001',
        fechaVencimiento: null,
        cantidadDisponible: 40,
      },
    ]);
    expect(resultado.totalDisponible).toBe(40);
  });

  it('descarta los lotes cuyo estado vigente no es disponible', async () => {
    const { repository } = capturando((c) => {
      if (c.sql.includes('from "lote"')) return [filaStock];
      if (c.sql.includes('from "estado_lote"'))
        return [[LOTE, 2, 'vencido', USUARIO, FECHA]];
      return [];
    });

    const resultado = await repository.listarStock({
      idHospital: HOSPITAL,
      idFarmaco: FARMACO,
    });

    expect(resultado.lotes).toEqual([]);
    expect(resultado.totalDisponible).toBe(0);
  });
});

describe('createLoteRepository.listarRecetas', () => {
  it('acota por hospital y por paciente cuando vienen', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listarRecetas({
      idHospital: HOSPITAL,
      idFarmaco: FARMACO,
      idPaciente: PACIENTE,
      limit: 20,
      offset: 0,
    });

    const consulta = una(consultas, /from "receta".*order by/);
    expect(consulta.sql).toContain('"receta"."fecha_baja" is null');
    expect(consulta.params).toEqual([HOSPITAL, FARMACO, PACIENTE, 20]);
  });

  it('ignora tildes al ordenar por apellido y nombre', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listarRecetas({
      idHospital: HOSPITAL,
      orden: 'apellido',
      direccion: 'asc',
      limit: 20,
      offset: 0,
    });

    const consulta = una(consultas, /from "receta"[\s\S]*order by/);
    expect(consulta.sql).toContain(
      'lower(translate("persona_paciente"."apellido",',
    );
    expect(consulta.sql).toContain(
      'lower(translate("persona_paciente"."nombre",',
    );
  });

  it('trae el estado vigente de cada receta de la pagina', async () => {
    const { consultas, repository } = capturando((c) => {
      if (c.sql.includes('select count(*)')) return [[1]];
      if (c.sql.includes('from "receta"')) return [filaReceta];
      return [filaEstadoReceta];
    });

    const resultado = await repository.listarRecetas({
      idHospital: HOSPITAL,
      limit: 20,
      offset: 0,
    });

    expect(una(consultas, /from "estado_receta"/).sql).toMatch(
      /order by .* desc/,
    );
    expect(resultado.filas[0]).toMatchObject({
      id: RECETA,
      estado: 'consumida',
      hospitalNombre: 'Hospital Central',
      unidadesPendientes: 25,
      ultimoCambioEstado: {
        numero: 1,
        estado: 'consumida',
        usuarioNombre: 'Ana',
        usuarioApellido: 'Pérez',
        fecha: FECHA,
      },
    });
  });

  it('sin hospital en el filtro lista las recetas de todos los hospitales', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listarRecetas({
      idPaciente: PACIENTE,
      limit: 20,
      offset: 0,
    });

    const consulta = una(consultas, /from "receta"[\s\S]*order by/);
    expect(consulta.params).toEqual([PACIENTE, 20]);
  });

  it('filtra por estado vigente con un subquery escalar', async () => {
    // El estado no vive en `receta`: hay que leer el vigente de `estado_receta`.
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('select count(*)') ? [[0]] : [],
    );

    await repository.listarRecetas({
      idHospital: HOSPITAL,
      estado: 'disponible',
      limit: 20,
      offset: 0,
    });

    const consulta = una(consultas, /from "receta"[\s\S]*order by/);
    expect(consulta.sql).toContain('from "estado_receta"');
    expect(consulta.params).toContain('disponible');
  });
});

describe('createLoteRepository.buscarPorId', () => {
  it('devuelve undefined si el lote no existe o esta dado de baja', async () => {
    const { consultas, repository } = capturando();

    await expect(repository.buscarPorId(LOTE)).resolves.toBeUndefined();
    expect(una(consultas, /from "lote"/).sql).toContain('"fecha_baja" is null');
  });

  it('trae el lote con su estado vigente', async () => {
    const { repository } = capturando((c) =>
      c.sql.includes('from "lote"') ? [filaLote] : [['descartado']],
    );

    await expect(repository.buscarPorId(LOTE)).resolves.toMatchObject({
      id: LOTE,
      idHospital: HOSPITAL,
      cantidadDisponible: 90,
      estado: 'descartado',
    });
  });
});

describe('createLoteRepository.obtenerEstadoLoteActual', () => {
  it('toma el estado de mayor numero', async () => {
    const { consultas, repository } = capturando(() => [filaEstadoLote]);

    await expect(
      repository.obtenerEstadoLoteActual(LOTE),
    ).resolves.toMatchObject({
      numero: 2,
      estado: 'vencido',
      idUsuario: USUARIO,
    });

    expect(una(consultas, /from "estado_lote"/).sql).toMatch(
      /order by .* desc/,
    );
  });
});

describe('createLoteRepository.registrarEstadoLote', () => {
  it('escribe el estado con el autor del actor', async () => {
    const { consultas, repository } = capturando(() => [filaEstadoLote]);

    await repository.registrarEstadoLote({
      idLote: LOTE,
      idUsuario: USUARIO,
      estado: 'vencido',
    });

    expect(una(consultas, /insert into "estado_lote"/).params).toEqual([
      LOTE,
      USUARIO,
      'vencido',
    ]);
  });
});

describe('createLoteRepository.obtenerReceta', () => {
  it('trae la receta con su estado vigente', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('from "receta"') ? [filaReceta] : [filaHistorialReceta],
    );

    await expect(repository.obtenerReceta(RECETA)).resolves.toMatchObject({
      id: RECETA,
      idHospital: HOSPITAL,
      estado: 'consumida',
      ultimoCambioEstado: { estado: 'consumida', usuarioNombre: 'Ana' },
    });

    expect(una(consultas, /from "estado_receta"/).sql).toMatch(
      /order by .* asc/,
    );
  });

  it('devuelve undefined si no existe', async () => {
    const { repository } = capturando();

    await expect(repository.obtenerReceta(RECETA)).resolves.toBeUndefined();
  });
});

describe('createLoteRepository.registrarEstadoReceta', () => {
  it('escribe el estado con el autor del actor', async () => {
    const { consultas, repository } = capturando(() => [
      [3, 'vencida', USUARIO, FECHA],
    ]);

    await repository.registrarEstadoReceta({
      idReceta: RECETA,
      idUsuario: USUARIO,
      estado: 'vencida',
    });

    expect(una(consultas, /insert into "estado_receta"/).params).toEqual([
      RECETA,
      USUARIO,
      'vencida',
    ]);
  });
});

describe('createLoteRepository.dispensarReceta', () => {
  const DISPENSACION = {
    idLote: LOTE,
    idReceta: RECETA,
    idUsuario: USUARIO,
    cantidad: 10,
    fechaRetiro: '2026-03-15',
    observacion: null,
  };

  /**
   * Respuestas para una receta con `unidades` (o sin tope en `null`) y
   * `retirado` unidades ya retiradas. El orden de los `if` refleja el orden de
   * las sentencias: lock, suma de retiros, descuento, estado y retiro.
   */
  function respuestas(unidades: number | null, retirado: number) {
    return (c: Consulta) => {
      if (c.sql.includes('for update')) return [[unidades]];
      if (c.sql.includes('sum(')) return [[retirado]];
      if (c.sql.includes('returning "cantidad_disponible"')) return [[90]];
      if (c.sql.includes('returning "numero"')) return [[12]];
      if (c.sql.includes('returning "id"')) return [[RETIRO_ID]];
      if (c.sql.includes('order by')) return [[12]];
      return [];
    };
  }

  it('toma el lock de la receta antes de leer los retiros', async () => {
    // El lock serializa dos dispensaciones concurrentes de la misma
    // receta: sin el, los dos leen el mismo saldo y se pasa el tope
    // de unidades.
    const { consultas, repository } = capturando(respuestas(30, 5));

    await repository.dispensarReceta(DISPENSACION);

    expect(consultas[0].sql).toContain('for update');
    expect(consultas[0].sql).toContain('"receta"');
  });

  it('descuenta el lote y liga el retiro al estado vigente', async () => {
    const { consultas, repository } = capturando(respuestas(30, 5));

    await expect(repository.dispensarReceta(DISPENSACION)).resolves.toEqual({
      dispensado: true,
      id: RETIRO_ID,
      cantidadDisponible: 90,
      unidadesPendientes: 15,
      consumida: false,
    });

    // Retiro parcial: no se crea un estado `consumida`, se referencia el
    // vigente.
    expect(del(consultas, /insert into "estado_receta"/)).toHaveLength(0);
    expect(una(consultas, /insert into "retiro"/).params).toEqual([
      LOTE,
      RECETA,
      12,
      10,
      '2026-03-15',
      null,
    ]);
  });

  it('consume la receta cuando el retiro agota las unidades', async () => {
    const { consultas, repository } = capturando(respuestas(30, 20));

    await expect(repository.dispensarReceta(DISPENSACION)).resolves.toEqual({
      dispensado: true,
      id: RETIRO_ID,
      cantidadDisponible: 90,
      unidadesPendientes: 0,
      consumida: true,
    });

    const estado = una(consultas, /insert into "estado_receta"/);
    expect(estado.params).toEqual([RECETA, USUARIO, 'consumida']);
    expect(una(consultas, /insert into "retiro"/).params).toEqual([
      LOTE,
      RECETA,
      12,
      10,
      '2026-03-15',
      null,
    ]);
  });

  it('no descuenta si la cantidad supera las unidades pendientes', async () => {
    const { consultas, repository } = capturando(respuestas(30, 25));

    await expect(repository.dispensarReceta(DISPENSACION)).resolves.toEqual({
      dispensado: false,
      motivo: 'excede',
    });

    // Solo el lock y la suma: no se toco el stock ni se asento el retiro.
    expect(consultas).toHaveLength(2);
    expect(del(consultas, /update "lote"/)).toHaveLength(0);
  });

  it('informa stock cuando el guard del UPDATE pierde la carrera', async () => {
    // Sin tope (`unidades null`) y sin filas descontadas: el motivo es stock.
    const { repository } = capturando((c) => {
      if (c.sql.includes('for update')) return [[null]];
      if (c.sql.includes('sum(')) return [[0]];
      return [];
    });

    await expect(repository.dispensarReceta(DISPENSACION)).resolves.toEqual({
      dispensado: false,
      motivo: 'stock',
    });
  });

  it('si la receta desapareció entre medio no descuenta', async () => {
    const { consultas, repository } = capturando(() => []);

    await expect(repository.dispensarReceta(DISPENSACION)).resolves.toEqual({
      dispensado: false,
      motivo: 'excede',
    });

    expect(consultas).toHaveLength(1);
    expect(del(consultas, /update "lote"/)).toHaveLength(0);
  });
});

describe('createLoteRepository.crearRecetas', () => {
  it('inserta las recetas y sus estados iniciales en una transacci�n', async () => {
    const { consultas, repository } = capturando((c) => {
      if (
        c.sql.includes('insert into "receta"') &&
        c.sql.includes('returning')
      ) {
        return [[RECETA], ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']];
      }
      return [];
    });

    await expect(
      repository.crearRecetas({
        idHospital: HOSPITAL,
        idPaciente: PACIENTE,
        idPersona: MEDICO,
        recetas: [
          {
            idFarmaco: FARMACO,
            unidades: 10,
            dosis: '1 cada 8 h',
            descripcion: null,
            fechaVencimiento: null,
          },
          {
            idFarmaco: FARMACO,
            unidades: null,
            dosis: null,
            descripcion: 'Uso continuo',
            fechaVencimiento: '2027-01-01',
          },
        ],
      }),
    ).resolves.toEqual({
      ids: [RECETA, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    });

    expect(consultas).toHaveLength(2);
    expect(consultas[0].sql).toContain('insert into "receta"');
    expect(consultas[1].sql).toContain('insert into "estado_receta"');
    // Un estado inicial por receta creada.
    expect(consultas[1].params).toEqual([
      RECETA,
      null,
      'disponible',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      'disponible',
    ]);
  });
});

describe('createLoteRepository.actualizarReceta', () => {
  it('actualiza la receta activa y devuelve su id', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('update "receta"') ? [[RECETA]] : [],
    );

    await expect(
      repository.actualizarReceta({
        idReceta: RECETA,
        idFarmaco: FARMACO,
        unidades: 20,
        dosis: 'Nueva dosis',
        descripcion: null,
        fechaVencimiento: '2027-02-01',
      }),
    ).resolves.toEqual({ id: RECETA });

    const consulta = una(consultas, /update "receta"/);
    expect(consulta.sql).toContain('"fecha_baja" is null');
    expect(consulta.params).toEqual(
      expect.arrayContaining([
        RECETA,
        FARMACO,
        20,
        'Nueva dosis',
        '2027-02-01',
      ]),
    );
  });

  it('devuelve undefined si la receta no existe o est� dada de baja', async () => {
    const { repository } = capturando(() => []);
    await expect(
      repository.actualizarReceta({
        idReceta: RECETA,
        idFarmaco: FARMACO,
        unidades: null,
        dosis: null,
        descripcion: null,
        fechaVencimiento: null,
      }),
    ).resolves.toBeUndefined();
  });
});

describe('createLoteRepository.darDeBajaReceta', () => {
  it('marca fecha_baja y devuelve el id', async () => {
    const { consultas, repository } = capturando((c) =>
      c.sql.includes('update "receta"') ? [[RECETA]] : [],
    );

    await expect(repository.darDeBajaReceta(RECETA)).resolves.toEqual({
      id: RECETA,
    });

    const consulta = una(consultas, /update "receta"/);
    expect(consulta.sql).toContain('"fecha_baja"');
    expect(consulta.sql).toContain('"fecha_baja" is null');
    expect(consulta.params).toContain(RECETA);
  });

  it('devuelve undefined si ya estaba dada de baja', async () => {
    const { repository } = capturando(() => []);
    await expect(repository.darDeBajaReceta(RECETA)).resolves.toBeUndefined();
  });
});

describe('createLoteRepository.obtenerReceta (campos nuevos)', () => {
  it('selecciona unidadesRetiradas en la consulta', async () => {
    const { consultas, repository } = capturando(() => []);
    await repository.obtenerReceta(RECETA);
    const consulta = una(consultas, /from "receta"/);
    expect(consulta.sql).toMatch(/cantidad_retirada/i);
  });
});
