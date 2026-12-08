import { describe, expect, it, vi } from 'vitest';

import type { FarmacoRepository } from '../src/modules/farmaco/farmaco.repository.js';
import { createFarmacoService } from '../src/modules/farmaco/farmaco.service.js';
import type { CrearFarmacoBody } from '../src/modules/farmaco/farmaco.schemas.js';

const FARMACO = '33333333-3333-4333-8333-333333333333';
const PA = '44444444-4444-4444-8444-444444444444';
const EX = '55555555-5555-4555-8555-555555555555';
const CONDICION = '66666666-6666-4666-8666-666666666666';
const RELACIONADO = '77777777-7777-4777-8777-777777777777';

function buildRepository(
  overrides: Partial<FarmacoRepository> = {},
): FarmacoRepository {
  return {
    buscarPorId: vi.fn().mockResolvedValue(undefined),
    buscarPorTexto: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    listarCondiciones: vi.fn().mockResolvedValue([]),
    listarPrincipiosActivos: vi.fn().mockResolvedValue([]),
    listarExcipientes: vi.fn().mockResolvedValue([]),
    listarContraindicaciones: vi.fn().mockResolvedValue({ en: [], con: [] }),
    crear: vi.fn().mockResolvedValue({ id: FARMACO }),
    actualizar: vi.fn().mockResolvedValue(true),
    darDeBaja: vi.fn().mockResolvedValue(true),
    crearPrincipioActivo: vi.fn().mockResolvedValue({ id: PA }),
    actualizarPrincipioActivo: vi.fn().mockResolvedValue(true),
    darDeBajaPrincipioActivo: vi.fn().mockResolvedValue(true),
    crearExcipiente: vi.fn().mockResolvedValue({ id: EX }),
    actualizarExcipiente: vi.fn().mockResolvedValue(true),
    darDeBajaExcipiente: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

function buildService(repository = buildRepository()) {
  return { service: createFarmacoService({ repository }), repository };
}

/** Error de Postgres envuelto en dos niveles de `cause`, como lo reporta `pg`. */
function errorDe(codigo: string, constraint: string): Error {
  const interno = new Error(constraint) as Error & {
    code: string;
    constraint: string;
  };
  interno.code = codigo;
  interno.constraint = constraint;
  return new Error('fallo', { cause: new Error('-/-', { cause: interno }) });
}

const CUERPO: CrearFarmacoBody = {
  nombreComercial: 'Paracetamol 500 mg',
  gtin: '77900000000001',
  descripcion: 'Analgesico',
  presentacion: 'Caja x 20 comprimidos',
  cantidad: 500,
  unidad: 'mg',
  laboratorio: 'Acme',
  principiosActivos: [{ idPrincipioActivo: PA, cantidad: 500, unidad: 'mg' }],
  excipientes: [
    { idExcipiente: EX, cantidad: 10, unidad: 'mg', funcion: 'Excipiente' },
  ],
  contraindicadoEn: [CONDICION],
  contraindicadoCon: [RELACIONADO],
};

describe('createFarmacoService.obtener', () => {
  it('devuelve el detalle del farmaco', async () => {
    const detalle = {
      id: FARMACO,
      nombreComercial: 'Paracetamol 500 mg',
      descripcion: null,
      presentacion: null,
      cantidad: 500,
      unidad: 'mg',
      laboratorio: null,
      fechaAlta: new Date('2026-01-01T00:00:00Z'),
      principiosActivos: [],
      excipientes: [],
      contraindicadoEn: [],
      contraindicadoCon: [],
    };
    const { service } = buildService(
      buildRepository({ buscarPorId: vi.fn().mockResolvedValue(detalle) }),
    );

    await expect(service.obtener(FARMACO)).resolves.toBe(detalle);
  });

  it('devuelve 404 si no existe', async () => {
    const { service } = buildService();

    await expect(service.obtener(FARMACO)).rejects.toMatchObject({
      status: 404,
      code: 'FARMACO_NO_ENCONTRADO',
    });
  });
});

describe('createFarmacoService.buscar', () => {
  it('pasa el termino y el tamaño de pagina al repositorio', async () => {
    const { service, repository } = buildService();

    await service.buscar({ search: 'para', pagina: 1, porPagina: 5 });

    expect(repository.buscarPorTexto).toHaveBeenCalledWith('para', 5, 0);
  });

  it('calcula el offset a partir de la pagina', async () => {
    const { service, repository } = buildService();

    await service.buscar({ search: '', pagina: 3, porPagina: 20 });

    expect(repository.buscarPorTexto).toHaveBeenCalledWith('', 20, 40);
  });
});

describe('createFarmacoService.listarCondiciones', () => {
  it('delega en el repositorio', async () => {
    const condiciones = [
      { id: CONDICION, nombre: 'Hepatitis', tipo: null, descripcion: null },
    ];
    const { service, repository } = buildService(
      buildRepository({
        listarCondiciones: vi.fn().mockResolvedValue(condiciones),
      }),
    );

    await expect(service.listarCondiciones()).resolves.toEqual(condiciones);
    expect(repository.listarCondiciones).toHaveBeenCalled();
  });
});

describe('createFarmacoService catalogos para el alta', () => {
  it('delega el listado de principios activos', async () => {
    const principios = [{ id: PA, nombre: 'Paracetamol' }];
    const { service, repository } = buildService(
      buildRepository({
        listarPrincipiosActivos: vi.fn().mockResolvedValue(principios),
      }),
    );

    await expect(service.listarPrincipiosActivos()).resolves.toEqual(
      principios,
    );
    expect(repository.listarPrincipiosActivos).toHaveBeenCalled();
  });

  it('delega el listado de excipientes', async () => {
    const excipientes = [{ id: EX, nombre: 'Almidón de maíz' }];
    const { service, repository } = buildService(
      buildRepository({
        listarExcipientes: vi.fn().mockResolvedValue(excipientes),
      }),
    );

    await expect(service.listarExcipientes()).resolves.toEqual(excipientes);
    expect(repository.listarExcipientes).toHaveBeenCalled();
  });
});

describe('createFarmacoService.crear', () => {
  it('manda los cinco conjuntos al repositorio', async () => {
    const { service, repository } = buildService();

    await expect(service.crear(CUERPO)).resolves.toEqual({ id: FARMACO });

    expect(repository.crear).toHaveBeenCalledWith({
      nombreComercial: 'Paracetamol 500 mg',
      gtin: '77900000000001',
      descripcion: 'Analgesico',
      presentacion: 'Caja x 20 comprimidos',
      cantidad: 500,
      unidad: 'mg',
      laboratorio: 'Acme',
      principiosActivos: [
        { idPrincipioActivo: PA, cantidad: 500, unidad: 'mg' },
      ],
      excipientes: [
        { idExcipiente: EX, cantidad: 10, unidad: 'mg', funcion: 'Excipiente' },
      ],
      contraindicadoEn: [CONDICION],
      contraindicadoCon: [RELACIONADO],
    });
  });

  it('los opcionales ausentes llegan como null, no undefined', async () => {
    const { service, repository } = buildService();

    await service.crear({
      nombreComercial: 'Ibuprofeno',
      gtin: '77900000000002',
      principiosActivos: [],
      excipientes: [],
      contraindicadoEn: [],
      contraindicadoCon: [],
    });

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        descripcion: null,
        presentacion: null,
        cantidad: null,
        unidad: null,
        laboratorio: null,
        principiosActivos: [],
        excipientes: [],
        contraindicadoEn: [],
        contraindicadoCon: [],
      }),
    );
  });

  it('la contraindicacion se guarda en el sentido farmaco -> relacionado', async () => {
    // El `id_farmaco` es siempre el farmaco nuevo; el relacionado va en la
    // segunda columna. Mandarlo al reves haria que el detalle no muestre la
    // relacion declarada.
    const { service, repository } = buildService();

    await service.crear({ ...CUERPO, contraindicadoCon: [RELACIONADO] });

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ contraindicadoCon: [RELACIONADO] }),
    );
  });

  it('traduce un principio activo inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe(
              '23503',
              'farmaco_pa_id_principio_activo_principio_activo_id_fk',
            ),
          ),
      }),
    );

    await expect(service.crear(CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'PRINCIPIO_ACTIVO_INVALIDO',
    });
  });

  it('traduce un excipiente inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'farmaco_ex_id_excipiente_excipiente_id_fk'),
          ),
      }),
    );

    await expect(service.crear(CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'EXCIPIENTE_INVALIDO',
    });
  });

  it('traduce una condicion inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'contraindicado_en_id_condicion_condicion_id_fk'),
          ),
      }),
    );

    await expect(service.crear(CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'CONDICION_INVALIDA',
    });
  });

  it('traduce un farmaco relacionado inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe(
              '23503',
              'contraindicado_con_id_farmaco_relacionado_farmaco_id_fk',
            ),
          ),
      }),
    );

    await expect(service.crear(CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'FARMACO_RELACIONADO_INVALIDO',
    });
  });

  it('traduce la autocontraindicacion a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23514', 'contraindicado_con_distintos_check'),
          ),
      }),
    );

    await expect(service.crear(CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'AUTOCONTRAINDICACION',
    });
  });

  it('traduce un GTIN repetido a 400 con el error en el campo', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi.fn().mockRejectedValue(errorDe('23505', 'farmaco_gtin_uidx')),
      }),
    );

    await expect(service.crear(CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'GTIN_DUPLICADO',
      details: [{ field: 'gtin' }],
    });
  });

  it.each([
    'farmaco_pa_asignacion_activa_idx',
    'farmaco_ex_asignacion_activa_idx',
    'contraindicado_en_asignacion_activa_idx',
    'contraindicado_con_asignacion_activa_idx',
  ])('traduce el indice repetido %s a 400', async (indice) => {
    const { service } = buildService(
      buildRepository({
        crear: vi.fn().mockRejectedValue(errorDe('23505', indice)),
      }),
    );

    await expect(service.crear(CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'ASIGNACION_DUPLICADA',
    });
  });

  it('deja pasar los errores desconocidos', async () => {
    const original = new Error('se cayo la conexion');
    const { service } = buildService(
      buildRepository({ crear: vi.fn().mockRejectedValue(original) }),
    );

    await expect(service.crear(CUERPO)).rejects.toBe(original);
  });
});

describe('createFarmacoService.actualizar', () => {
  it('reemplaza la fila y devuelve el id', async () => {
    const { service, repository } = buildService();

    await expect(service.actualizar(FARMACO, CUERPO)).resolves.toEqual({
      id: FARMACO,
    });

    expect(repository.actualizar).toHaveBeenCalledWith(
      FARMACO,
      expect.objectContaining({
        nombreComercial: 'Paracetamol 500 mg',
        principiosActivos: [
          { idPrincipioActivo: PA, cantidad: 500, unidad: 'mg' },
        ],
        contraindicadoEn: [CONDICION],
      }),
    );
  });

  it('devuelve 404 si el farmaco no existe (0 filas)', async () => {
    const { service } = buildService(
      buildRepository({ actualizar: vi.fn().mockResolvedValue(false) }),
    );

    await expect(service.actualizar(FARMACO, CUERPO)).rejects.toMatchObject({
      status: 404,
      code: 'FARMACO_NO_ENCONTRADO',
    });
  });

  it('traduce los errores de FK igual que el alta', async () => {
    const { service } = buildService(
      buildRepository({
        actualizar: vi
          .fn()
          .mockRejectedValue(
            errorDe(
              '23503',
              'farmaco_pa_id_principio_activo_principio_activo_id_fk',
            ),
          ),
      }),
    );

    await expect(service.actualizar(FARMACO, CUERPO)).rejects.toMatchObject({
      status: 400,
      code: 'PRINCIPIO_ACTIVO_INVALIDO',
    });
  });
});

describe('createFarmacoService.darDeBaja', () => {
  it('delega en el repositorio', async () => {
    const { service, repository } = buildService();

    await service.darDeBaja(FARMACO);

    expect(repository.darDeBaja).toHaveBeenCalledWith(FARMACO);
  });

  it('devuelve 404 si el farmaco no existe', async () => {
    const { service } = buildService(
      buildRepository({ darDeBaja: vi.fn().mockResolvedValue(false) }),
    );

    await expect(service.darDeBaja(FARMACO)).rejects.toMatchObject({
      status: 404,
      code: 'FARMACO_NO_ENCONTRADO',
    });
  });
});

describe('createFarmacoService catalogo de principios activos', () => {
  it('crea con el nombre recibido', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearPrincipioActivo({ nombre: 'Paracetamol' }),
    ).resolves.toEqual({ id: PA });
    expect(repository.crearPrincipioActivo).toHaveBeenCalledWith('Paracetamol');
  });

  it('actualizar devuelve 404 si no existe', async () => {
    const { service } = buildService(
      buildRepository({
        actualizarPrincipioActivo: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(
      service.actualizarPrincipioActivo(PA, { nombre: 'Nuevo' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'PRINCIPIO_ACTIVO_NO_ENCONTRADO',
    });
  });

  it('dar de baja devuelve 404 si no existe', async () => {
    const { service } = buildService(
      buildRepository({
        darDeBajaPrincipioActivo: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(service.darDeBajaPrincipioActivo(PA)).rejects.toMatchObject({
      status: 404,
      code: 'PRINCIPIO_ACTIVO_NO_ENCONTRADO',
    });
  });
});

describe('createFarmacoService catalogo de excipientes', () => {
  it('crea con el nombre recibido', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearExcipiente({ nombre: 'Almidón' }),
    ).resolves.toEqual({ id: EX });
    expect(repository.crearExcipiente).toHaveBeenCalledWith('Almidón');
  });

  it('actualizar devuelve 404 si no existe', async () => {
    const { service } = buildService(
      buildRepository({
        actualizarExcipiente: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(
      service.actualizarExcipiente(EX, { nombre: 'Nuevo' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'EXCIPIENTE_NO_ENCONTRADO',
    });
  });

  it('dar de baja devuelve 404 si no existe', async () => {
    const { service } = buildService(
      buildRepository({
        darDeBajaExcipiente: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(service.darDeBajaExcipiente(EX)).rejects.toMatchObject({
      status: 404,
      code: 'EXCIPIENTE_NO_ENCONTRADO',
    });
  });
});
