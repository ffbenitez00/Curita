import { describe, expect, it, vi } from 'vitest';

import type { CondicionRepository } from '../src/modules/condicion/condicion.repository.js';
import { createCondicionService } from '../src/modules/condicion/condicion.service.js';

const CONDICION = '11111111-1111-4111-8111-111111111111';
const FARMACO = '22222222-2222-4222-8222-222222222222';

/**
 * Error de Postgres envuelto en dos niveles de `cause`, como lo reporta `pg`:
 * el `code` y el `constraint` no estan en el error externo.
 */
function errorDe(codigo: string, constraint: string): Error {
  const interno = new Error(constraint) as Error & {
    code?: string;
    constraint?: string;
  };
  interno.code = codigo;
  interno.constraint = constraint;
  return new Error('fallo', { cause: new Error('-/-', { cause: interno }) });
}

function buildRepository(
  overrides: Partial<CondicionRepository> = {},
): CondicionRepository {
  return {
    listar: vi.fn().mockResolvedValue([]),
    obtenerActiva: vi.fn().mockResolvedValue({ id: CONDICION }),
    crear: vi.fn().mockResolvedValue({ id: CONDICION }),
    editar: vi.fn().mockResolvedValue(true),
    darDeBaja: vi.fn().mockResolvedValue(true),
    existeFarmaco: vi.fn().mockResolvedValue(true),
    agregarContraindicadoEn: vi.fn().mockResolvedValue({ id: 'ce1' }),
    quitarContraindicadoEn: vi.fn().mockResolvedValue(true),
    agregarContraindicadoCon: vi.fn().mockResolvedValue({ id: 'cc1' }),
    quitarContraindicadoCon: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

function buildService(repository = buildRepository()) {
  return { service: createCondicionService({ repository }), repository };
}

describe('createCondicionService.listar', () => {
  it('delega en el repositorio', async () => {
    const condiciones = [
      {
        id: CONDICION,
        nombre: 'Asma',
        tipo: null,
        descripcion: null,
        contraindicadoEn: [],
      },
    ];
    const { service, repository } = buildService(
      buildRepository({ listar: vi.fn().mockResolvedValue(condiciones) }),
    );

    await expect(service.listar()).resolves.toEqual(condiciones);
    expect(repository.listar).toHaveBeenCalled();
  });
});

describe('createCondicionService.crear', () => {
  it('crea la condicion con los campos nulos por defecto', async () => {
    const { service, repository } = buildService();

    await expect(service.crear({ nombre: 'Asma' })).resolves.toEqual({
      id: CONDICION,
    });
    expect(repository.crear).toHaveBeenCalledWith({
      nombre: 'Asma',
      tipo: null,
      descripcion: null,
    });
  });

  it('nombre repetido entre activas responde 409', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(errorDe('23505', 'condicion_nombre_activo_idx')),
      }),
    );

    await expect(service.crear({ nombre: 'Asma' })).rejects.toMatchObject({
      status: 409,
      code: 'CONDICION_DUPLICADA',
    });
  });
});

describe('createCondicionService.editar', () => {
  it('mapea solo los campos enviados', async () => {
    const { service, repository } = buildService();

    await service.editar(CONDICION, { nombre: 'Asma grave' });
    expect(repository.editar).toHaveBeenCalledWith(CONDICION, {
      nombre: 'Asma grave',
    });
  });

  it('condicion inexistente o dada de baja responde 404', async () => {
    const { service } = buildService(
      buildRepository({ editar: vi.fn().mockResolvedValue(false) }),
    );

    await expect(
      service.editar(CONDICION, { nombre: 'Asma' }),
    ).rejects.toMatchObject({ status: 404, code: 'CONDICION_NO_ENCONTRADA' });
  });

  it('nombre repetido entre activas responde 409', async () => {
    const { service } = buildService(
      buildRepository({
        editar: vi
          .fn()
          .mockRejectedValue(errorDe('23505', 'condicion_nombre_activo_idx')),
      }),
    );

    await expect(
      service.editar(CONDICION, { nombre: 'Fiebre' }),
    ).rejects.toMatchObject({ status: 409, code: 'CONDICION_DUPLICADA' });
  });
});

describe('createCondicionService.darDeBaja', () => {
  it('da de baja y devuelve', async () => {
    const { service, repository } = buildService();

    await expect(service.darDeBaja(CONDICION)).resolves.toBeUndefined();
    expect(repository.darDeBaja).toHaveBeenCalledWith(CONDICION);
  });

  it('condicion inexistente o ya dada de baja responde 404', async () => {
    const { service } = buildService(
      buildRepository({ darDeBaja: vi.fn().mockResolvedValue(false) }),
    );

    await expect(service.darDeBaja(CONDICION)).rejects.toMatchObject({
      status: 404,
      code: 'CONDICION_NO_ENCONTRADA',
    });
  });
});

describe('createCondicionService.agregarContraindicadoEn', () => {
  it('agrega el par condicion x farmaco', async () => {
    const { service, repository } = buildService();

    await expect(
      service.agregarContraindicadoEn(CONDICION, { idFarmaco: FARMACO }),
    ).resolves.toEqual({ id: 'ce1' });
    expect(repository.agregarContraindicadoEn).toHaveBeenCalledWith({
      idCondicion: CONDICION,
      idFarmaco: FARMACO,
    });
  });

  it('condicion inexistente o dada de baja responde 404 sin tocar el repo', async () => {
    const { service, repository } = buildService(
      buildRepository({ obtenerActiva: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.agregarContraindicadoEn(CONDICION, { idFarmaco: FARMACO }),
    ).rejects.toMatchObject({ status: 404, code: 'CONDICION_NO_ENCONTRADA' });
    expect(repository.agregarContraindicadoEn).not.toHaveBeenCalled();
  });

  it('farmaco inexistente responde 404', async () => {
    const { service, repository } = buildService(
      buildRepository({ existeFarmaco: vi.fn().mockResolvedValue(false) }),
    );

    await expect(
      service.agregarContraindicadoEn(CONDICION, { idFarmaco: FARMACO }),
    ).rejects.toMatchObject({ status: 404, code: 'FARMACO_NO_ENCONTRADO' });
    expect(repository.agregarContraindicadoEn).not.toHaveBeenCalled();
  });

  it('par repetido responde 409', async () => {
    const { service } = buildService(
      buildRepository({
        agregarContraindicadoEn: vi
          .fn()
          .mockRejectedValue(
            errorDe('23505', 'contraindicado_en_asignacion_activa_idx'),
          ),
      }),
    );

    await expect(
      service.agregarContraindicadoEn(CONDICION, { idFarmaco: FARMACO }),
    ).rejects.toMatchObject({ status: 409, code: 'ASIGNACION_DUPLICADA' });
  });

  it('la FK tras una carrera tambien responde 404', async () => {
    const { service } = buildService(
      buildRepository({
        agregarContraindicadoEn: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'contraindicado_en_id_farmaco_farmaco_id_fk'),
          ),
      }),
    );

    await expect(
      service.agregarContraindicadoEn(CONDICION, { idFarmaco: FARMACO }),
    ).rejects.toMatchObject({ status: 404, code: 'FARMACO_NO_ENCONTRADO' });
  });
});

describe('createCondicionService.quitarContraindicadoEn', () => {
  it('quita el par activo', async () => {
    const { service, repository } = buildService();

    await expect(
      service.quitarContraindicadoEn(CONDICION, 'ce1'),
    ).resolves.toBeUndefined();
    expect(repository.quitarContraindicadoEn).toHaveBeenCalledWith(
      CONDICION,
      'ce1',
    );
  });

  it('par inexistente o ya dado de baja responde 404', async () => {
    const { service } = buildService(
      buildRepository({
        quitarContraindicadoEn: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(
      service.quitarContraindicadoEn(CONDICION, 'ce1'),
    ).rejects.toMatchObject({
      status: 404,
      code: 'CONTRAINDICACION_NO_ENCONTRADA',
    });
  });
});

describe('createCondicionService.agregarContraindicadoCon', () => {
  it('agrega el par farmaco x farmaco', async () => {
    const { service, repository } = buildService();

    await expect(
      service.agregarContraindicadoCon(FARMACO, { idRelacionado: CONDICION }),
    ).resolves.toEqual({ id: 'cc1' });
    expect(repository.agregarContraindicadoCon).toHaveBeenCalledWith({
      idFarmaco: FARMACO,
      idFarmacoRelacionado: CONDICION,
    });
  });

  it('algun farmaco inexistente responde 404 sin insertar', async () => {
    const { service, repository } = buildService(
      buildRepository({ existeFarmaco: vi.fn().mockResolvedValue(false) }),
    );

    await expect(
      service.agregarContraindicadoCon(FARMACO, { idRelacionado: CONDICION }),
    ).rejects.toMatchObject({ status: 404, code: 'FARMACO_NO_ENCONTRADO' });
    expect(repository.agregarContraindicadoCon).not.toHaveBeenCalled();
  });

  it('un farmaco consigo mismo traduce el check del schema a 422', async () => {
    const { service } = buildService(
      buildRepository({
        agregarContraindicadoCon: vi
          .fn()
          .mockRejectedValue(
            errorDe('23514', 'contraindicado_con_distintos_check'),
          ),
      }),
    );

    await expect(
      service.agregarContraindicadoCon(FARMACO, { idRelacionado: FARMACO }),
    ).rejects.toMatchObject({ status: 422, code: 'AUTOCONTRAINDICACION' });
  });

  it('par repetido responde 409', async () => {
    const { service } = buildService(
      buildRepository({
        agregarContraindicadoCon: vi
          .fn()
          .mockRejectedValue(
            errorDe('23505', 'contraindicado_con_asignacion_activa_idx'),
          ),
      }),
    );

    await expect(
      service.agregarContraindicadoCon(FARMACO, { idRelacionado: CONDICION }),
    ).rejects.toMatchObject({ status: 409, code: 'ASIGNACION_DUPLICADA' });
  });
});

describe('createCondicionService.quitarContraindicadoCon', () => {
  it('quita el par activo', async () => {
    const { service, repository } = buildService();

    await expect(
      service.quitarContraindicadoCon(FARMACO, CONDICION),
    ).resolves.toBeUndefined();
    expect(repository.quitarContraindicadoCon).toHaveBeenCalledWith(
      FARMACO,
      CONDICION,
    );
  });

  it('par inexistente o ya dado de baja responde 404', async () => {
    const { service } = buildService(
      buildRepository({
        quitarContraindicadoCon: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(
      service.quitarContraindicadoCon(FARMACO, CONDICION),
    ).rejects.toMatchObject({
      status: 404,
      code: 'CONTRAINDICACION_NO_ENCONTRADA',
    });
  });
});
