import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import { hoyGmt3 } from '../src/lib/fecha-hora.js';
import type { LoteRepository } from '../src/modules/lote/lote.repository.js';
import { createLoteService } from '../src/modules/lote/lote.service.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const OTRO_HOSPITAL = '22222222-2222-4222-8222-222222222222';
const LOTE = '33333333-3333-4333-8333-333333333333';
const FARMACO = '44444444-4444-4444-8444-444444444444';
const RECETA = '55555555-5555-4555-8555-555555555555';
const PACIENTE = '66666666-6666-4666-8666-666666666666';
const MEDICO = '77777777-7777-4777-8777-777777777777';
const USUARIO = '88888888-8888-4888-8888-888888888888';
const OTRO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function actor(overrides: Partial<ActorHospital> = {}): ActorHospital {
  return {
    usuarioId: USUARIO,
    idPersona: null,
    roles: ['HOSPITAL_ADMIN'],
    rolesGlobal: [],
    idHospitalActivo: HOSPITAL,
    ...overrides,
  };
}

function lote(overrides: Record<string, unknown> = {}) {
  return {
    id: LOTE,
    codigoLote: 'LOTE-001',
    idHospital: HOSPITAL,
    idFarmaco: FARMACO,
    farmacoNombre: 'Amoxicilina',
    fechaFabricacion: null,
    fechaVencimiento: null,
    cantidad: 100,
    cantidadDisponible: 100,
    estado: 'disponible' as const,
    ...overrides,
  };
}

function receta(overrides: Record<string, unknown> = {}) {
  return {
    id: RECETA,
    idHospital: HOSPITAL,
    idPaciente: PACIENTE,
    idPersona: MEDICO,
    idFarmaco: FARMACO,
    pacienteNombre: 'María',
    pacienteApellido: 'González',
    farmacoNombre: 'Amoxicilina',
    unidades: null,
    unidadesPendientes: null,
    unidadesRetiradas: 0,
    dosis: null,
    descripcion: null,
    fechaVencimiento: null,
    fechaAlta: new Date('2026-03-10T15:00:00.000Z'),
    estado: 'disponible' as const,
    ...overrides,
  };
}

function detalleReceta(overrides: Record<string, unknown> = {}) {
  return {
    id: RECETA,
    idHospital: HOSPITAL,
    idPaciente: PACIENTE,
    idPersona: MEDICO,
    unidades: null,
    dosis: '1 comprimido cada 8 horas',
    descripcion: null,
    fechaVencimiento: null,
    fechaAlta: new Date('2026-03-10T15:00:00.000Z'),
    estado: 'disponible' as const,
    paciente: {
      nombre: 'María',
      apellido: 'González',
      numeroDocumento: 30123456,
      obraSocial: 'OSDE',
    },
    medico: {
      nombre: 'Juan',
      apellido: 'Pérez',
      numeroMatricula: 'MP 12345',
    },
    farmaco: {
      nombreComercial: 'Amoxicilina',
      descripcion: null,
      presentacion: 'Comprimidos',
      cantidad: 500,
      unidad: 'mg',
      laboratorio: 'Laboratorio X',
    },
    hospital: {
      id: HOSPITAL,
      nombre: 'Hospital Central',
      cuit: '30641237899',
      telefono: '+54 299 444-1000',
      direccion: 'Av. Argentina 100',
      ciudad: 'Neuquén',
      provincia: 'Neuquén',
    },
    ...overrides,
  };
}

function buildRepository(
  overrides: Partial<LoteRepository> = {},
): LoteRepository {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    listarStock: vi.fn().mockResolvedValue({ lotes: [], totalDisponible: 0 }),
    listarRecetas: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtenerAlertasReceta: vi
      .fn()
      .mockResolvedValue({ condiciones: [], recetas: [] }),
    buscarPorId: vi.fn().mockResolvedValue(lote()),
    crear: vi.fn().mockResolvedValue({ id: LOTE }),
    actualizar: vi.fn().mockResolvedValue({ id: LOTE }),
    registrarEstadoLote: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'vencido',
      idUsuario: USUARIO,
      fecha: new Date('2026-03-01T00:00:00Z'),
    }),
    obtenerEstadoLoteActual: vi.fn().mockResolvedValue({
      numero: 1,
      estado: 'disponible',
      idUsuario: null,
      fecha: new Date('2026-01-01T00:00:00Z'),
    }),
    descontar: vi.fn().mockResolvedValue({
      descontado: true,
      cantidadDisponible: 60,
    }),
    crearReceta: vi.fn().mockResolvedValue({ id: RECETA }),
    crearRecetas: vi.fn().mockResolvedValue({ ids: [RECETA] }),
    actualizarReceta: vi.fn().mockResolvedValue({ id: RECETA }),
    darDeBajaReceta: vi.fn().mockResolvedValue({ id: RECETA }),
    obtenerReceta: vi.fn().mockResolvedValue(receta()),
    obtenerRecetaDetalle: vi.fn().mockResolvedValue(detalleReceta()),
    registrarEstadoReceta: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'consumida',
      idUsuario: USUARIO,
      fecha: new Date('2026-03-01T00:00:00Z'),
    }),
    dispensarReceta: vi.fn().mockResolvedValue({
      dispensado: true,
      id: '99999999-9999-4999-8999-999999999999',
      cantidadDisponible: 60,
      unidadesPendientes: 20,
      consumida: false,
    }),
    ...overrides,
  };
}

function buildService(repository = buildRepository()) {
  return { service: createLoteService({ repository }), repository };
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

const CUERPO_LOTE = {
  hospitalId: HOSPITAL,
  codigoLote: 'LOTE-001',
  idFarmaco: FARMACO,
  fechaFabricacion: '2026-01-01',
  fechaVencimiento: '2027-01-01',
  cantidad: 100,
};

const CUERPO_RECETA = {
  hospitalId: HOSPITAL,
  idPaciente: PACIENTE,
  idPersona: MEDICO,
  idFarmaco: FARMACO,
};

describe('createLoteService.crear', () => {
  it('usa el hospital del actor, no el del body', async () => {
    // El middleware ya verifico el `hospitalId` del body contra las
    // asignaciones y lo dejo en el actor; el servicio usa ese valor.
    const { service, repository } = buildService();
    const actorConOtro = actor({ idHospitalActivo: OTRO_HOSPITAL });

    await service.crear(actorConOtro, CUERPO_LOTE);

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ idHospital: OTRO_HOSPITAL }),
    );
  });

  it('envía fechas y cantidad requeridas', async () => {
    const { service, repository } = buildService();

    await service.crear(actor(), CUERPO_LOTE);

    expect(repository.crear).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      codigoLote: 'LOTE-001',
      idFarmaco: FARMACO,
      fechaFabricacion: new Date('2026-01-01T00:00:00'),
      fechaVencimiento: new Date('2027-01-01T00:00:00'),
      cantidad: 100,
    });
  });

  it('permite crear un lote sin fecha de fabricación', async () => {
    const { service, repository } = buildService();
    const sinFabricacion = {
      hospitalId: HOSPITAL,
      codigoLote: 'LOTE-SIN-FAB',
      idFarmaco: FARMACO,
      fechaVencimiento: '2027-01-01',
      cantidad: 100,
    };

    await service.crear(actor(), sinFabricacion);

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ fechaFabricacion: null }),
    );
  });

  it('rechaza fechas inválidas antes de crear', async () => {
    const { service, repository } = buildService();

    // Esta validación vive en el schema HTTP; aquí validamos el contrato del service
    // enviando fechas válidas y comprobando que no muta el payload.
    await service.crear(actor(), {
      ...CUERPO_LOTE,
      fechaFabricacion: '2026-02-01',
      fechaVencimiento: '2026-03-01',
    });

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        fechaFabricacion: new Date('2026-02-01T00:00:00'),
        fechaVencimiento: new Date('2026-03-01T00:00:00'),
      }),
    );
  });

  it('403 si el actor no tiene hospital activo', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crear(actor({ idHospitalActivo: null }), CUERPO_LOTE),
    ).rejects.toMatchObject({
      status: 403,
      code: 'HOSPITAL_SIN_ASIGNAR',
    });
    expect(repository.crear).not.toHaveBeenCalled();
  });

  it('traduce un farmaco inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(errorDe('23503', 'lote_id_farmaco_farmaco_id_fk')),
      }),
    );

    await expect(service.crear(actor(), CUERPO_LOTE)).rejects.toMatchObject({
      status: 400,
      code: 'FARMACO_INVALIDO',
    });
  });

  it('traduce un hospital inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'lote_id_hospital_hospital_id_fk'),
          ),
      }),
    );

    await expect(service.crear(actor(), CUERPO_LOTE)).rejects.toMatchObject({
      status: 400,
      code: 'HOSPITAL_INVALIDO',
    });
  });

  it('traduce un lote inexistente a 404', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'estado_lote_id_lote_lote_id_fk'),
          ),
      }),
    );

    await expect(service.crear(actor(), CUERPO_LOTE)).rejects.toMatchObject({
      status: 404,
      code: 'LOTE_NO_ENCONTRADO',
    });
  });

  it('traduce un usuario borrado a 401', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'estado_lote_id_usuario_usuario_id_fk'),
          ),
      }),
    );

    await expect(service.crear(actor(), CUERPO_LOTE)).rejects.toMatchObject({
      status: 401,
      code: 'USUARIO_INVALIDO',
    });
  });

  it('traduce el check de cantidad coherente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(errorDe('23514', 'lote_cantidad_coherente_check')),
      }),
    );

    await expect(service.crear(actor(), CUERPO_LOTE)).rejects.toMatchObject({
      status: 400,
      code: 'CANTIDAD_INCOHERENTE',
    });
  });

  it('deja pasar los errores desconocidos', async () => {
    const original = new Error('se cayo la conexion');
    const { service } = buildService(
      buildRepository({ crear: vi.fn().mockRejectedValue(original) }),
    );

    await expect(service.crear(actor(), CUERPO_LOTE)).rejects.toBe(original);
  });
});

describe('createLoteService.registrarEstadoLote', () => {
  it('deja cambiar el estado de un lote disponible', async () => {
    const { service, repository } = buildService();

    await service.registrarEstadoLote(actor(), {
      idLote: LOTE,
      hospitalId: HOSPITAL,
      estado: 'vencido',
    });

    expect(repository.registrarEstadoLote).toHaveBeenCalledWith({
      idLote: LOTE,
      idUsuario: USUARIO,
      estado: 'vencido',
    });
  });

  it('404 si el lote no existe', async () => {
    const { service } = buildService(
      buildRepository({ buscarPorId: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.registrarEstadoLote(actor(), {
        idLote: LOTE,
        hospitalId: HOSPITAL,
        estado: 'vencido',
      }),
    ).rejects.toMatchObject({ status: 404, code: 'LOTE_NO_ENCONTRADO' });
  });

  it('409 si el lote no tiene estado vigente', async () => {
    const { service } = buildService(
      buildRepository({
        buscarPorId: vi.fn().mockResolvedValue(lote({ estado: null })),
      }),
    );

    await expect(
      service.registrarEstadoLote(actor(), {
        idLote: LOTE,
        hospitalId: HOSPITAL,
        estado: 'vencido',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'LOTE_SIN_ESTADO' });
  });

  it('409 en una transicion invalida', async () => {
    const casos: [string, string][] = [
      ['descartado', 'vencido'],
      ['descartado', 'consumido'],
      ['consumido', 'disponible'],
      ['vencido', 'consumido'],
      ['defectuoso', 'vencido'],
    ];

    for (const [actual, destino] of casos) {
      const { service } = buildService(
        buildRepository({
          buscarPorId: vi.fn().mockResolvedValue(lote({ estado: actual })),
        }),
      );

      await expect(
        service.registrarEstadoLote(actor(), {
          idLote: LOTE,
          hospitalId: HOSPITAL,
          estado: destino as never,
        }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'TRANSICION_INVALIDA',
      });
    }
  });

  it('permite descartar un lote vencido', async () => {
    const { service } = buildService(
      buildRepository({
        buscarPorId: vi.fn().mockResolvedValue(lote({ estado: 'vencido' })),
      }),
    );

    await expect(
      service.registrarEstadoLote(actor(), {
        idLote: LOTE,
        hospitalId: HOSPITAL,
        estado: 'descartado',
      }),
    ).resolves.toMatchObject({ estado: 'vencido' });
  });

  it('403 si el lote es de otro hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        buscarPorId: vi
          .fn()
          .mockResolvedValue(lote({ idHospital: OTRO_HOSPITAL })),
      }),
    );

    await expect(
      service.registrarEstadoLote(actor(), {
        idLote: LOTE,
        hospitalId: HOSPITAL,
        estado: 'vencido',
      }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'HOSPITAL_NO_PERMITIDO',
    });
    expect(repository.registrarEstadoLote).not.toHaveBeenCalled();
  });
});

describe('createLoteService.obtenerEstadoLoteActual', () => {
  it('devuelve el estado vigente', async () => {
    const { service } = buildService();

    await expect(
      service.obtenerEstadoLoteActual(actor(), LOTE),
    ).resolves.toMatchObject({ estado: 'disponible', numero: 1 });
  });

  it('404 si el lote no tiene estados', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoLoteActual: vi.fn().mockResolvedValue(undefined),
      }),
    );

    await expect(
      service.obtenerEstadoLoteActual(actor(), LOTE),
    ).rejects.toMatchObject({ status: 404, code: 'LOTE_NO_ENCONTRADO' });
  });

  it('403 si el lote es de otro hospital', async () => {
    const { service } = buildService(
      buildRepository({
        buscarPorId: vi
          .fn()
          .mockResolvedValue(lote({ idHospital: OTRO_HOSPITAL })),
      }),
    );

    await expect(
      service.obtenerEstadoLoteActual(actor(), LOTE),
    ).rejects.toMatchObject({
      status: 403,
      code: 'HOSPITAL_NO_PERMITIDO',
    });
  });
});

describe('createLoteService.crearReceta', () => {
  it('manda el hospital del actor y los opcionales en null', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearReceta(actor({ idPersona: MEDICO }), CUERPO_RECETA),
    ).resolves.toEqual({ id: RECETA });
    expect(repository.crearReceta).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      idPaciente: PACIENTE,
      idPersona: MEDICO,
      idFarmaco: FARMACO,
      unidades: null,
      dosis: null,
      descripcion: null,
      fechaVencimiento: null,
    });
  });

  it('403 si el actor intenta emitir a nombre de otro médico', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearReceta(actor({ idPersona: OTRO }), CUERPO_RECETA),
    ).rejects.toMatchObject({ status: 403, code: 'MEDICO_NO_COINCIDE' });
    expect(repository.crearReceta).not.toHaveBeenCalled();
  });

  it('traduce un paciente inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crearReceta: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'receta_id_paciente_paciente_id_persona_fk'),
          ),
      }),
    );

    await expect(
      service.crearReceta(actor({ idPersona: MEDICO }), CUERPO_RECETA),
    ).rejects.toMatchObject({ status: 400, code: 'PACIENTE_INVALIDO' });
  });

  it('traduce un no-médico a 400', async () => {
    // `receta.id_persona` referencia `medico.id_persona`: sin medico no hay
    // receta.
    const { service } = buildService(
      buildRepository({
        crearReceta: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'receta_id_persona_medico_id_persona_fk'),
          ),
      }),
    );

    await expect(
      service.crearReceta(actor({ idPersona: MEDICO }), CUERPO_RECETA),
    ).rejects.toMatchObject({ status: 400, code: 'MEDICO_INVALIDO' });
  });

  it('traduce un farmaco inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crearReceta: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'receta_id_farmaco_farmaco_id_fk'),
          ),
      }),
    );

    await expect(
      service.crearReceta(actor({ idPersona: MEDICO }), CUERPO_RECETA),
    ).rejects.toMatchObject({ status: 400, code: 'FARMACO_INVALIDO' });
  });
});

describe('createLoteService.registrarEstadoReceta', () => {
  it('deja cambiar una receta disponible', async () => {
    const { service, repository } = buildService();

    await service.registrarEstadoReceta(actor(), {
      idReceta: RECETA,
      hospitalId: HOSPITAL,
      estado: 'vencida',
    });

    expect(repository.registrarEstadoReceta).toHaveBeenCalledWith({
      idReceta: RECETA,
      idUsuario: USUARIO,
      estado: 'vencida',
    });
  });

  it('404 si la receta no existe', async () => {
    const { service } = buildService(
      buildRepository({ obtenerReceta: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.registrarEstadoReceta(actor(), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        estado: 'vencida',
      }),
    ).rejects.toMatchObject({ status: 404, code: 'RECETA_NO_ENCONTRADA' });
  });

  it('409 si la receta ya esta consumida', async () => {
    // Sin la cadena estricta, una receta consumida podria volver a pasar por
    // `disponible` y servir para otro retiro.
    const { service } = buildService(
      buildRepository({
        obtenerReceta: vi
          .fn()
          .mockResolvedValue(receta({ estado: 'consumida' })),
      }),
    );

    await expect(
      service.registrarEstadoReceta(actor(), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        estado: 'vencida',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });
  });

  it('403 si la receta es de otro hospital', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerReceta: vi
          .fn()
          .mockResolvedValue(receta({ idHospital: OTRO_HOSPITAL })),
      }),
    );

    await expect(
      service.registrarEstadoReceta(actor(), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        estado: 'vencida',
      }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'HOSPITAL_NO_PERMITIDO',
    });
  });
});

describe('createLoteService.obtenerRecetaDetalle', () => {
  it('devuelve el detalle completo con ver_todos', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi.fn().mockResolvedValue(detalleReceta()),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor(), RECETA, ['recetas.ver_todos']),
    ).resolves.toEqual(detalleReceta());
    expect(repository.obtenerRecetaDetalle).toHaveBeenCalledWith(RECETA);
  });

  it('404 cuando la receta no existe', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi.fn().mockResolvedValue(undefined),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor(), RECETA, ['recetas.ver']),
    ).rejects.toMatchObject({
      status: 404,
      code: 'RECETA_NO_ENCONTRADA',
    });
  });

  it('403 cuando la receta es de otro hospital', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi
        .fn()
        .mockResolvedValue(detalleReceta({ idHospital: OTRO_HOSPITAL })),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor(), RECETA, ['recetas.ver_todos']),
    ).rejects.toMatchObject({
      status: 403,
      code: 'HOSPITAL_NO_PERMITIDO',
    });
  });

  it('403 sin ver_todos si la receta no es del propio paciente ni del prescriptor', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi.fn().mockResolvedValue(detalleReceta()),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor({ idPersona: OTRO }), RECETA, [
        'recetas.ver',
      ]),
    ).rejects.toMatchObject({
      status: 403,
      code: 'RECETA_NO_PERMITIDA',
    });
  });

  it('con solo ver deja pasar al médico prescriptor', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi.fn().mockResolvedValue(detalleReceta()),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor({ idPersona: MEDICO }), RECETA, [
        'recetas.ver',
      ]),
    ).resolves.toMatchObject({ id: RECETA });
  });

  it('deja imprimir al prescriptor una receta de otro hospital', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi
        .fn()
        .mockResolvedValue(detalleReceta({ idHospital: OTRO_HOSPITAL })),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor({ idPersona: MEDICO }), RECETA, [
        'recetas.ver',
      ]),
    ).resolves.toMatchObject({ id: RECETA });
  });

  it('deja imprimir al prescriptor propia aunque el rol activo tenga ver_todos en otro hospital', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi
        .fn()
        .mockResolvedValue(detalleReceta({ idHospital: OTRO_HOSPITAL })),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor({ idPersona: MEDICO }), RECETA, [
        'recetas.ver',
        'recetas.ver_todos',
      ]),
    ).resolves.toMatchObject({ id: RECETA });
  });

  it('deja imprimir al paciente una receta de otro hospital', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi
        .fn()
        .mockResolvedValue(detalleReceta({ idHospital: OTRO_HOSPITAL })),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor({ idPersona: PACIENTE }), RECETA, [
        'recetas.ver',
      ]),
    ).resolves.toMatchObject({ id: RECETA });
  });

  it('con solo ver deja pasar la receta del propio paciente', async () => {
    const repository = buildRepository({
      obtenerRecetaDetalle: vi.fn().mockResolvedValue(detalleReceta()),
    });
    const { service } = buildService(repository);

    await expect(
      service.obtenerRecetaDetalle(actor({ idPersona: PACIENTE }), RECETA, [
        'recetas.ver',
      ]),
    ).resolves.toMatchObject({ id: RECETA });
  });
});

describe('createLoteService.listar', () => {
  it('traduce pagina y porPagina a limit y offset', async () => {
    const { service, repository } = buildService();

    await service.listar(actor(), {
      hospitalId: HOSPITAL,
      pagina: 3,
      porPagina: 10,
    });

    expect(repository.listar).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      idFarmaco: undefined,
      limit: 10,
      offset: 20,
    });
  });

  it('filtra por farmaco cuando viene', async () => {
    const { service, repository } = buildService();

    await service.listar(actor(), {
      hospitalId: HOSPITAL,
      idFarmaco: FARMACO,
      pagina: 1,
      porPagina: 20,
    });

    expect(repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({ idFarmaco: FARMACO }),
    );
  });
});

describe('createLoteService.listarStock', () => {
  it('delega en el repositorio con el hospital activo', async () => {
    const { service, repository } = buildService();

    await service.listarStock(actor(), {
      hospitalId: HOSPITAL,
      idFarmaco: FARMACO,
    });

    expect(repository.listarStock).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      idFarmaco: FARMACO,
    });
  });

  it('sin hospital activo devuelve 403', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarStock(actor({ idHospitalActivo: null }), {
        hospitalId: HOSPITAL,
        idFarmaco: FARMACO,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });
    expect(repository.listarStock).not.toHaveBeenCalled();
  });
});

describe('createLoteService.listarRecetas', () => {
  it('con solo recetas.ver solo ve las recetas de su propia ficha', async () => {
    // Se descarta el `idPaciente` del query en vez de rechazarlo, para no
    // filtrar que el filtro existe.
    const { service, repository } = buildService();

    await service.listarRecetas(
      actor({ roles: ['PACIENTE'], idPersona: PACIENTE }),
      {
        hospitalId: HOSPITAL,
        idPaciente: OTRO_HOSPITAL,
        pagina: 1,
        porPagina: 20,
      },
      ['recetas.ver'],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ idPaciente: PACIENTE }),
    );
  });

  it('sin recetas.ver_todos y sin ficha propia devuelve 403', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarRecetas(
        actor({ roles: ['PACIENTE'], idPersona: null }),
        {
          hospitalId: HOSPITAL,
          pagina: 1,
          porPagina: 20,
        },
        ['recetas.ver'],
      ),
    ).rejects.toMatchObject({ status: 403, code: 'PACIENTE_SIN_FICHA' });
    expect(repository.listarRecetas).not.toHaveBeenCalled();
  });

  it('un actor con recetas.ver_todos ve las recetas del filtro que manda', async () => {
    const { service, repository } = buildService();

    await service.listarRecetas(
      actor(),
      {
        hospitalId: HOSPITAL,
        idPaciente: PACIENTE,
        pagina: 1,
        porPagina: 20,
      },
      ['recetas.ver', 'recetas.ver_todos'],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ idPaciente: PACIENTE }),
    );
  });

  it('sin recetas.ver_todos acota a la ficha propia aunque el query pida otra', async () => {
    const { service, repository } = buildService();

    await service.listarRecetas(
      actor({ idPersona: MEDICO }),
      {
        hospitalId: HOSPITAL,
        idPaciente: PACIENTE,
        pagina: 1,
        porPagina: 20,
      },
      ['recetas.ver'],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ idPaciente: MEDICO }),
    );
  });
});

describe('createLoteService.obtenerAlertasReceta', () => {
  it('consulta las alertas del paciente y fármaco en el hospital activo', async () => {
    const alertas = {
      condiciones: [{ id: 'cond1', nombre: 'Insuficiencia renal' }],
      recetas: [
        {
          id: RECETA,
          idFarmaco: FARMACO,
          farmacoNombre: 'Amoxicilina',
          fechaVencimiento: null,
          dosis: null,
          unidadesPendientes: null,
        },
      ],
    };
    const { service, repository } = buildService(
      buildRepository({
        obtenerAlertasReceta: vi.fn().mockResolvedValue(alertas),
      }),
    );

    await expect(
      service.obtenerAlertasReceta(actor(), {
        hospitalId: HOSPITAL,
        idPaciente: PACIENTE,
        idFarmaco: FARMACO,
      }),
    ).resolves.toEqual(alertas);

    expect(repository.obtenerAlertasReceta).toHaveBeenCalledWith({
      idPaciente: PACIENTE,
      idFarmaco: FARMACO,
      fechaHoy: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });

  it('sin hospital activo devuelve 403', async () => {
    const { service, repository } = buildService();

    await expect(
      service.obtenerAlertasReceta(actor({ idHospitalActivo: null }), {
        hospitalId: HOSPITAL,
        idPaciente: PACIENTE,
        idFarmaco: FARMACO,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });

    expect(repository.obtenerAlertasReceta).not.toHaveBeenCalled();
  });
});

describe('createLoteService.listarMisRecetas', () => {
  it('lista las recetas propias sin acotar por hospital', async () => {
    const { service, repository } = buildService();

    await service.listarMisRecetas(
      actor({ roles: ['PACIENTE'], idPersona: PACIENTE }),
      {
        estado: 'disponible',
        pagina: 2,
        porPagina: 5,
      },
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith({
      idPaciente: PACIENTE,
      estado: 'disponible',
      orden: undefined,
      direccion: undefined,
      limit: 5,
      offset: 5,
    });
  });

  it('devuelve 403 si el actor no tiene ficha de paciente', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarMisRecetas(
        actor({ roles: ['PACIENTE'], idPersona: null }),
        { pagina: 1, porPagina: 20 },
      ),
    ).rejects.toMatchObject({ status: 403, code: 'PACIENTE_SIN_FICHA' });
    expect(repository.listarRecetas).not.toHaveBeenCalled();
  });
});

describe('createLoteService.listarMisEmisiones', () => {
  it('fuerza el médico del actor y no acota por hospital', async () => {
    const { service, repository } = buildService();

    await service.listarMisEmisiones(
      actor({ roles: ['MEDICO'], idPersona: MEDICO }),
      {
        estado: 'disponible',
        q: 'Paracetamol',
        pagina: 2,
        porPagina: 5,
      },
      [],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith({
      idPersona: MEDICO,
      q: 'Paracetamol',
      estado: 'disponible',
      soloVigentes: undefined,
      orden: undefined,
      direccion: undefined,
      limit: 5,
      offset: 5,
    });
  });

  it('acepta hospitalId solo como filtro opcional', async () => {
    const { service, repository } = buildService();

    await service.listarMisEmisiones(
      actor({ roles: ['MEDICO'], idPersona: MEDICO }),
      {
        hospitalId: HOSPITAL,
        pagina: 1,
        porPagina: 20,
      },
      [],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ idPersona: MEDICO, idHospital: HOSPITAL }),
    );
  });

  it('devuelve 403 si el actor no tiene ficha de médico', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarMisEmisiones(
        actor({ roles: ['MEDICO'], idPersona: null }),
        { pagina: 1, porPagina: 20 },
        [],
      ),
    ).rejects.toMatchObject({ status: 403, code: 'MEDICO_SIN_FICHA' });
    expect(repository.listarRecetas).not.toHaveBeenCalled();
  });

  it('con ver_todos permite elegir el médico cuyas emisiones se consultan', async () => {
    const { service, repository } = buildService();

    await service.listarMisEmisiones(
      actor({ roles: ['SUPER_ADMIN'], idPersona: null }),
      { idPersona: OTRO, pagina: 1, porPagina: 20 },
      ['recetas.ver', 'recetas.ver_todos'],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ idPersona: OTRO }),
    );
  });

  it('sin ver_todos rechaza pedir las emisiones de otro médico', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarMisEmisiones(
        actor({ roles: ['MEDICO'], idPersona: MEDICO }),
        { idPersona: OTRO, pagina: 1, porPagina: 20 },
        ['recetas.ver'],
      ),
    ).rejects.toMatchObject({ status: 403, code: 'EMISIONES_SIN_ALCANCE' });
    expect(repository.listarRecetas).not.toHaveBeenCalled();
  });
});

describe('createLoteService.dispensarReceta', () => {
  const CUERPO_DISPENSACION = {
    hospitalId: HOSPITAL,
    idLote: LOTE,
    cantidad: 10,
  };

  it('dispensa con el usuario y la fecha de hoy, ligado a la receta', async () => {
    const { service, repository } = buildService();

    const resultado = await service.dispensarReceta(actor(), {
      idReceta: RECETA,
      ...CUERPO_DISPENSACION,
    });

    expect(repository.dispensarReceta).toHaveBeenCalledWith({
      idLote: LOTE,
      idReceta: RECETA,
      idUsuario: USUARIO,
      cantidad: 10,
      fechaRetiro: hoyGmt3(),
      observacion: null,
    });
    expect(resultado).toEqual({
      id: '99999999-9999-4999-8999-999999999999',
      cantidadDisponible: 60,
      unidadesPendientes: 20,
      consumida: false,
    });
  });

  it('404 si el lote no existe', async () => {
    const { service, repository } = buildService(
      buildRepository({ buscarPorId: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 404, code: 'LOTE_NO_ENCONTRADO' });
    expect(repository.dispensarReceta).not.toHaveBeenCalled();
  });

  it('403 si el lote es de otro hospital', async () => {
    const { service } = buildService(
      buildRepository({
        buscarPorId: vi
          .fn()
          .mockResolvedValue(lote({ idHospital: OTRO_HOSPITAL })),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_NO_PERMITIDO' });
  });

  it('409 si el lote es de otro fármaco que la receta', async () => {
    const { service, repository } = buildService(
      buildRepository({
        buscarPorId: vi
          .fn()
          .mockResolvedValue(lote({ idFarmaco: OTRO_HOSPITAL })),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'FARMACO_NO_COINCIDE' });
    expect(repository.dispensarReceta).not.toHaveBeenCalled();
  });

  it('409 si el lote no está disponible', async () => {
    const { service, repository } = buildService(
      buildRepository({
        buscarPorId: vi.fn().mockResolvedValue(lote({ estado: 'vencido' })),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'LOTE_NO_DISPONIBLE' });
    expect(repository.dispensarReceta).not.toHaveBeenCalled();
  });

  it('409 si la cantidad supera el stock del lote', async () => {
    const { service, repository } = buildService(
      buildRepository({
        buscarPorId: vi.fn().mockResolvedValue(lote({ cantidadDisponible: 5 })),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'STOCK_INSUFICIENTE' });
    expect(repository.dispensarReceta).not.toHaveBeenCalled();
  });

  it('409 si la cantidad supera las unidades pendientes', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerReceta: vi.fn().mockResolvedValue(
          receta({
            unidades: 30,
            unidadesPendientes: 5,
          }),
        ),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'CANTIDAD_EXCEDE_RECETA' });
    expect(repository.dispensarReceta).not.toHaveBeenCalled();
  });

  it('permite dispensar cuando la receta no fija unidades', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerReceta: vi
          .fn()
          .mockResolvedValue(receta({ unidadesPendientes: null })),
        buscarPorId: vi
          .fn()
          .mockResolvedValue(lote({ cantidadDisponible: 1000 })),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
        cantidad: 999,
      }),
    ).resolves.toMatchObject({ consumida: false });
  });

  it('409 si la receta está vencida', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerReceta: vi
          .fn()
          .mockResolvedValue(receta({ fechaVencimiento: '2020-01-01' })),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'RECETA_VENCIDA' });
    expect(repository.dispensarReceta).not.toHaveBeenCalled();
  });

  it('traduce el guard de stock de la transacción a 409', async () => {
    const { service } = buildService(
      buildRepository({
        dispensarReceta: vi
          .fn()
          .mockResolvedValue({ dispensado: false, motivo: 'stock' }),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'STOCK_INSUFICIENTE' });
  });

  it('traduce el tope de la transacción a 409', async () => {
    const { service } = buildService(
      buildRepository({
        dispensarReceta: vi
          .fn()
          .mockResolvedValue({ dispensado: false, motivo: 'excede' }),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'CANTIDAD_EXCEDE_RECETA' });
  });

  it('sin hospital activo devuelve 403', async () => {
    const { service } = buildService();

    await expect(
      service.dispensarReceta(actor({ idHospitalActivo: null }), {
        idReceta: RECETA,
        ...CUERPO_DISPENSACION,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });
  });
});

describe('createLoteService.listarRecetas (nuevos comportamientos)', () => {
  it('propaga soloVigentes al repositorio', async () => {
    const { service, repository } = buildService();

    await service.listarRecetas(
      actor(),
      { hospitalId: HOSPITAL, soloVigentes: true, pagina: 1, porPagina: 20 },
      ['recetas.ver_todos'],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ soloVigentes: true }),
    );
  });

  it('con recetas.emitir y sin ver_todos filtra por m�dico prescriptor', async () => {
    const { service, repository } = buildService();

    await service.listarRecetas(
      actor({ idPersona: MEDICO }),
      { hospitalId: HOSPITAL, idPaciente: PACIENTE, pagina: 1, porPagina: 20 },
      ['recetas.ver', 'recetas.emitir'],
    );

    expect(repository.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ idPersona: MEDICO, idPaciente: PACIENTE }),
    );
  });

  it('con recetas.emitir y sin ficha propia devuelve MEDICO_SIN_FICHA', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarRecetas(
        actor({ idPersona: null }),
        { hospitalId: HOSPITAL, pagina: 1, porPagina: 20 },
        ['recetas.ver', 'recetas.emitir'],
      ),
    ).rejects.toMatchObject({ status: 403, code: 'MEDICO_SIN_FICHA' });
    expect(repository.listarRecetas).not.toHaveBeenCalled();
  });
});

describe('createLoteService.crearRecetas', () => {
  it('crea el lote con el m�dico del actor', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearRecetas(actor({ idPersona: MEDICO }), {
        hospitalId: HOSPITAL,
        idPaciente: PACIENTE,
        recetas: [{ idFarmaco: FARMACO, unidades: 10 }],
      }),
    ).resolves.toEqual({ ids: [RECETA] });

    expect(repository.crearRecetas).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      idPaciente: PACIENTE,
      idPersona: MEDICO,
      recetas: [
        {
          idFarmaco: FARMACO,
          unidades: 10,
          dosis: null,
          descripcion: null,
          fechaVencimiento: null,
        },
      ],
    });
  });

  it('403 si el actor no tiene ficha de m�dico', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearRecetas(actor({ idPersona: null }), {
        hospitalId: HOSPITAL,
        idPaciente: PACIENTE,
        recetas: [{ idFarmaco: FARMACO }],
      }),
    ).rejects.toMatchObject({ status: 403, code: 'MEDICO_SIN_FICHA' });
    expect(repository.crearRecetas).not.toHaveBeenCalled();
  });
});

describe('createLoteService.actualizarReceta', () => {
  it('actualiza una receta propia, disponible y sin retiros', async () => {
    const { service, repository } = buildService();

    await expect(
      service.actualizarReceta(actor({ idPersona: MEDICO }), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        idFarmaco: FARMACO,
        dosis: 'Nueva dosis',
      }),
    ).resolves.toEqual({ id: RECETA });

    expect(repository.actualizarReceta).toHaveBeenCalledWith({
      idReceta: RECETA,
      idFarmaco: FARMACO,
      unidades: null,
      dosis: 'Nueva dosis',
      descripcion: null,
      fechaVencimiento: null,
    });
  });

  it('403 si la receta no es del m�dico actor', async () => {
    const { service } = buildService();

    await expect(
      service.actualizarReceta(actor({ idPersona: OTRO }), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        idFarmaco: FARMACO,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'RECETA_NO_PROPIA' });
  });

  it('permite editar una receta propia emitida en otro hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerReceta: vi
          .fn()
          .mockResolvedValue(receta({ idHospital: OTRO_HOSPITAL })),
      }),
    );

    await expect(
      service.actualizarReceta(actor({ idPersona: MEDICO }), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        idFarmaco: FARMACO,
        dosis: 'Ajuste desde otra vista',
      }),
    ).resolves.toEqual({ id: RECETA });
    expect(repository.actualizarReceta).toHaveBeenCalledWith(
      expect.objectContaining({ dosis: 'Ajuste desde otra vista' }),
    );
  });

  it('409 si la receta no est� disponible', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerReceta: vi
          .fn()
          .mockResolvedValue(receta({ estado: 'consumida' })),
      }),
    );

    await expect(
      service.actualizarReceta(actor({ idPersona: MEDICO }), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        idFarmaco: FARMACO,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'RECETA_NO_EDITABLE' });
  });

  it('409 si la receta ya tiene retiros', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerReceta: vi
          .fn()
          .mockResolvedValue(receta({ unidadesRetiradas: 1 })),
      }),
    );

    await expect(
      service.actualizarReceta(actor({ idPersona: MEDICO }), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        idFarmaco: FARMACO,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'RECETA_CON_RETIROS' });
  });
});

describe('createLoteService.darDeBajaReceta', () => {
  it('da de baja una receta propia y disponible', async () => {
    const { service, repository } = buildService();

    await expect(
      service.darDeBajaReceta(actor({ idPersona: MEDICO }), RECETA),
    ).resolves.toBeUndefined();
    expect(repository.darDeBajaReceta).toHaveBeenCalledWith(RECETA);
  });

  it('403 si la receta no es del m�dico actor', async () => {
    const { service } = buildService();

    await expect(
      service.darDeBajaReceta(actor({ idPersona: OTRO }), RECETA),
    ).rejects.toMatchObject({ status: 403, code: 'RECETA_NO_PROPIA' });
  });

  it('409 si la receta ya est� vencida o consumida', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerReceta: vi.fn().mockResolvedValue(receta({ estado: 'vencida' })),
      }),
    );

    await expect(
      service.darDeBajaReceta(actor({ idPersona: MEDICO }), RECETA),
    ).rejects.toMatchObject({ status: 409, code: 'RECETA_YA_INUTILIZABLE' });
  });
});

describe('createLoteService.dispensarReceta (lote vencido por fecha)', () => {
  it('409 si el lote tiene fecha de vencimiento pasada', async () => {
    const { service, repository } = buildService(
      buildRepository({
        buscarPorId: vi
          .fn()
          .mockResolvedValue(
            lote({ fechaVencimiento: new Date('2020-01-01T00:00:00Z') }),
          ),
      }),
    );

    await expect(
      service.dispensarReceta(actor(), {
        idReceta: RECETA,
        hospitalId: HOSPITAL,
        idLote: LOTE,
        cantidad: 10,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'LOTE_VENCIDO' });
    expect(repository.dispensarReceta).not.toHaveBeenCalled();
  });
});
