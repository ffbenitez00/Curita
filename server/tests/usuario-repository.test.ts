import { describe, expect, it, vi } from 'vitest';

import type { Executor } from '../src/db.js';
import { createUsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

/**
 * Fake del executor para `listar`. La cadena de drizzle resuelve en orden de
 * llamada: count, filas, asignaciones, y luego las cuatro consultas de
 * subtipo/especialidad que corre el `Promise.all` del enriquecimiento.
 */
function buildListadoExecutor(respuestas: unknown[][]) {
  let indice = 0;
  const cola = async () => respuestas[indice++] ?? [];

  const thenable = () => {
    const promesa = cola();
    const sujeto = {
      then: promesa.then.bind(promesa),
      catch: promesa.catch.bind(promesa),
      finally: promesa.finally.bind(promesa),
      orderBy: () => sujeto,
      limit: () => sujeto,
      offset: () => sujeto,
    };
    return sujeto;
  };

  type Cadena = {
    where: () => ReturnType<typeof thenable>;
    innerJoin: () => Cadena;
    leftJoin: () => Cadena;
  };
  const cadena: Cadena = {
    where: thenable,
    innerJoin: () => cadena,
    leftJoin: () => cadena,
  };
  const from = () => cadena;
  const select = vi.fn(() => ({ from }));

  const executor = { select } as unknown as Executor;
  return { executor, select };
}

describe('createUsuarioRepository.listarPorHospital', () => {
  const FILAS = [
    {
      id: 'u1',
      personaId: 'pA',
      nombre: 'Ana',
      apellido: 'Perez',
      email: 'ana@curita.com',
      numeroDocumento: 1,
      fechaBaja: null,
      rolNombre: 'MEDICO',
      posicion: 1,
    },
    {
      id: 'u2',
      personaId: 'pB',
      nombre: 'Beto',
      apellido: 'Quiroga',
      email: 'beto@curita.com',
      numeroDocumento: 2,
      fechaBaja: null,
      rolNombre: 'ENFERMERO',
      posicion: 2,
    },
    {
      id: 'u3',
      personaId: 'pC',
      nombre: 'Carla',
      apellido: 'Sosa',
      email: 'carla@curita.com',
      numeroDocumento: 3,
      fechaBaja: null,
      rolNombre: 'FARMACEUTA',
      posicion: 3,
    },
    {
      id: 'u4',
      personaId: 'pD',
      nombre: 'Diego',
      apellido: 'Torres',
      email: 'diego@curita.com',
      numeroDocumento: 4,
      fechaBaja: null,
      rolNombre: 'RECEPCIONISTA',
      posicion: 4,
    },
  ];

  const QUERY = { pagina: 1, porPagina: 20 };

  it('enriquece cada usuario con tipo y especialidades', async () => {
    const { executor } = buildListadoExecutor([
      [{ count: 4 }],
      FILAS,
      [
        {
          id: 'a1',
          idUsuario: 'u1',
          idRol: 'r1',
          rolNombre: 'MEDICO',
          idHospital: 'h1',
          hospitalNombre: 'Hospital 1',
          fechaAlta: new Date('2025-01-01'),
          fechaBaja: null,
        },
        {
          id: 'a2',
          idUsuario: 'u2',
          idRol: 'r2',
          rolNombre: 'ENFERMERO',
          idHospital: 'h1',
          hospitalNombre: 'Hospital 1',
          fechaAlta: new Date('2025-01-01'),
          fechaBaja: null,
        },
      ],
      [{ idPersona: 'pA' }, { idPersona: 'pC' }],
      [{ idPersona: 'pB' }],
      [{ idPersona: 'pC' }],
      [
        { idPersona: 'pA', idEspecialidad: 'e1' },
        { idPersona: 'pA', idEspecialidad: 'e2' },
      ],
    ]);

    const repo = createUsuarioRepository(executor);
    const resultado = await repo.listarPorHospital('h1', QUERY);

    expect(resultado.total).toBe(4);
    expect(resultado.items[0]).toMatchObject({
      id: 'u1',
      tipo: 'medico',
      especialidadIds: ['e1', 'e2'],
    });
    expect(resultado.items[1]).toMatchObject({
      id: 'u2',
      tipo: 'enfermero',
      especialidadIds: [],
    });
    // `medico` gana ante `farmaceuta` para la misma persona.
    expect(resultado.items[2]).toMatchObject({
      id: 'u3',
      tipo: 'medico',
      especialidadIds: [],
    });
    // Persona sin subtipo registrado.
    expect(resultado.items[3]).toMatchObject({
      id: 'u4',
      tipo: null,
      especialidadIds: [],
    });
  });

  it('no consulta subtipos cuando la pagina queda vacia', async () => {
    const { executor, select } = buildListadoExecutor([
      [{ count: 4 }],
      [], // pagina 5 de 4: sin filas
    ]);

    const repo = createUsuarioRepository(executor);
    const resultado = await repo.listarPorHospital('h1', {
      ...QUERY,
      pagina: 5,
    });

    expect(resultado.items).toEqual([]);
    // Solo corrieron count + filas; el enriquecimiento se salteo.
    expect(select).toHaveBeenCalledTimes(2);
  });
});
