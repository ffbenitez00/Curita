import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import type {
  EstadoEstudioActual,
  EstudioRepository,
} from '../src/modules/estudio/estudio.repository.js';
import { createEstudioService } from '../src/modules/estudio/estudio.service.js';

function buildRepository(
  overrides: Partial<EstudioRepository> = {},
): EstudioRepository {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    crear: vi.fn().mockResolvedValue({ id: 'e1' }),
    registrarEstado: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'en_revision',
      idUsuario: 'u1',
      fecha: new Date('2026-01-01T00:00:00Z'),
    }),
    obtenerEstadoActual: vi.fn().mockResolvedValue(undefined),
    listarCondiciones: vi.fn().mockResolvedValue([]),
    asociarCondicion: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function buildService(repository = buildRepository()) {
  return { service: createEstudioService({ repository }), repository };
}

function actor(overrides: Partial<ActorHospital> = {}): ActorHospital {
  return {
    usuarioId: 'u1',
    idPersona: 'p1',
    roles: ['SUPER_ADMIN'],
    rolesGlobal: ['SUPER_ADMIN'],
    idHospitalActivo: 'h1',
    ...overrides,
  };
}

const ESTADO_PENDIENTE: EstadoEstudioActual = {
  numero: 1,
  estado: 'pendiente',
  idUsuario: null,
  fecha: new Date('2026-01-01T00:00:00Z'),
};

describe('createEstudioService.listar', () => {
  it('pasa los filtros del query al repositorio', async () => {
    const { service, repository } = buildService();

    await service.listar(actor(), {
      idHospital: 'h9',
      limit: 20,
      offset: 0,
    });

    expect(repository.listar).toHaveBeenCalledWith({
      idHospital: 'h9',
      idPaciente: undefined,
      limit: 20,
      offset: 0,
    });
  });

  it('un PACIENTE no puede listar estudios de otro paciente', async () => {
    const { service, repository } = buildService();

    await service.listar(actor({ roles: ['PACIENTE'], idPersona: 'p1' }), {
      // Intento de leer la ficha de otro paciente.
      idPaciente: 'otro',
      limit: 20,
      offset: 0,
    });

    expect(repository.listar).toHaveBeenCalledWith({
      idPaciente: 'p1',
      idHospital: undefined,
      limit: 20,
      offset: 0,
    });
  });

  it('un PACIENTE sin ficha no puede listar', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listar(actor({ roles: ['PACIENTE'], idPersona: null }), {
        limit: 20,
        offset: 0,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'PACIENTE_SIN_FICHA' });

    expect(repository.listar).not.toHaveBeenCalled();
  });

  it('un MEDICO si puede filtrar por cualquier paciente', async () => {
    const { service, repository } = buildService();

    await service.listar(actor({ roles: ['MEDICO'] }), {
      idPaciente: 'otro',
      limit: 20,
      offset: 0,
    });

    expect(repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({ idPaciente: 'otro' }),
    );
  });
});

describe('createEstudioService.crear', () => {
  const body = {
    idPaciente: 'p1',
    descripcion: 'Hemograma',
    adjuntoUrl: null,
    idCondiciones: ['c1'],
  };

  it('un SUPER_ADMIN puede dejar el hospital en null', async () => {
    const { service, repository } = buildService();

    await service.crear(actor({ roles: ['SUPER_ADMIN'] }), body);

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ idHospital: null }),
    );
  });

  it('un HOSPITAL_ADMIN queda forzado a su hospital', async () => {
    const { service, repository } = buildService();

    await service.crear(actor({ roles: ['HOSPITAL_ADMIN'] }), {
      ...body,
      // Intento de colarse en otro hospital.
      idHospital: 'otro',
    });

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ idHospital: 'h1' }),
    );
  });

  it('un HOSPITAL_ADMIN sin hospital asignado no puede crear', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crear(
        actor({ roles: ['HOSPITAL_ADMIN'], idHospitalActivo: null }),
        body,
      ),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });

    expect(repository.crear).not.toHaveBeenCalled();
  });

  it('traduce un paciente inexistente a 400', async () => {
    const repository = buildRepository({
      crear: vi
        .fn()
        .mockRejectedValue(
          errorDe('23503', 'estudio_id_paciente_paciente_id_persona_fk'),
        ),
    });
    const { service } = buildService(repository);

    await expect(service.crear(actor(), body)).rejects.toMatchObject({
      status: 400,
      code: 'PACIENTE_INVALIDO',
    });
  });

  it('traduce un hospital inexistente a 400', async () => {
    const repository = buildRepository({
      crear: vi
        .fn()
        .mockRejectedValue(
          errorDe('23503', 'estudio_id_hospital_hospital_id_fk'),
        ),
    });
    const { service } = buildService(repository);

    await expect(service.crear(actor(), body)).rejects.toMatchObject({
      status: 400,
      code: 'HOSPITAL_INVALIDO',
    });
  });

  it('traduce una condicion inexistente a 400', async () => {
    const repository = buildRepository({
      crear: vi
        .fn()
        .mockRejectedValue(
          errorDe('23503', 'estudio_condicion_id_condicion_condicion_id_fk'),
        ),
    });
    const { service } = buildService(repository);

    await expect(service.crear(actor(), body)).rejects.toMatchObject({
      status: 400,
      code: 'CONDICION_INVALIDA',
    });
  });

  it('propaga un error que no es de constraint', async () => {
    const original = new Error('boom');
    const repository = buildRepository({
      crear: vi.fn().mockRejectedValue(original),
    });
    const { service } = buildService(repository);

    await expect(service.crear(actor(), body)).rejects.toBe(original);
  });
});

describe('createEstudioService.registrarEstado', () => {
  it('deja avanzar de pendiente a en_revision', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(ESTADO_PENDIENTE),
      }),
    );

    const resultado = await service.registrarEstado({
      idEstudio: 'e1',
      estado: 'en_revision',
      idUsuario: 'u1',
    });

    expect(repository.registrarEstado).toHaveBeenCalledWith({
      idEstudio: 'e1',
      idUsuario: 'u1',
      estado: 'en_revision',
    });
    expect(resultado.numero).toBe(2);
  });

  it('rechaza aceptado -> pendiente con 409', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue({
          ...ESTADO_PENDIENTE,
          numero: 3,
          estado: 'aceptado',
        }),
      }),
    );

    await expect(
      service.registrarEstado({
        idEstudio: 'e1',
        estado: 'pendiente',
        idUsuario: 'u1',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('rechaza saltear la revision', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(ESTADO_PENDIENTE),
      }),
    );

    await expect(
      service.registrarEstado({
        idEstudio: 'e1',
        estado: 'aceptado',
        idUsuario: 'u1',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });
  });

  it('no deja volver atras desde en_revision', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue({
          ...ESTADO_PENDIENTE,
          numero: 2,
          estado: 'en_revision',
        }),
      }),
    );

    await expect(
      service.registrarEstado({
        idEstudio: 'e1',
        estado: 'pendiente',
        idUsuario: 'u1',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });
  });

  it('no deja volver a cambiar un estudio aceptado', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue({
          ...ESTADO_PENDIENTE,
          numero: 3,
          estado: 'aceptado',
        }),
      }),
    );

    await expect(
      service.registrarEstado({
        idEstudio: 'e1',
        estado: 'en_revision',
        idUsuario: 'u1',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });
  });

  it('devuelve 404 si el estudio no tiene estados', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(undefined),
      }),
    );

    await expect(
      service.registrarEstado({
        idEstudio: 'e1',
        estado: 'en_revision',
        idUsuario: 'u1',
      }),
    ).rejects.toMatchObject({ status: 404, code: 'ESTUDIO_NO_ENCONTRADO' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('traduce un usuario que ya no existe a 401', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(ESTADO_PENDIENTE),
        registrarEstado: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'estado_estudio_id_usuario_usuario_id_fk'),
          ),
      }),
    );

    await expect(
      service.registrarEstado({
        idEstudio: 'e1',
        estado: 'en_revision',
        idUsuario: 'u-borrado',
      }),
    ).rejects.toMatchObject({ status: 401, code: 'USUARIO_INVALIDO' });
  });

  it('traduce una FK del estudio inexistente a 404', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(ESTADO_PENDIENTE),
        registrarEstado: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'estado_estudio_id_estudio_estudio_id_fk'),
          ),
      }),
    );

    await expect(
      service.registrarEstado({
        idEstudio: 'e1',
        estado: 'en_revision',
        idUsuario: 'u1',
      }),
    ).rejects.toMatchObject({ status: 404, code: 'ESTUDIO_NO_ENCONTRADO' });
  });
});

describe('createEstudioService.obtenerEstadoActual', () => {
  it('devuelve el estado de mayor numero', async () => {
    const vigente: EstadoEstudioActual = {
      numero: 3,
      estado: 'aceptado',
      idUsuario: 'u2',
      fecha: new Date('2026-02-01T00:00:00Z'),
    };
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(vigente),
      }),
    );

    await expect(service.obtenerEstadoActual('e1')).resolves.toEqual(vigente);
  });

  it('devuelve 404 si el estudio no existe', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(undefined),
      }),
    );

    await expect(service.obtenerEstadoActual('e1')).rejects.toMatchObject({
      status: 404,
      code: 'ESTUDIO_NO_ENCONTRADO',
    });
  });
});

describe('createEstudioService.listarCondiciones', () => {
  it('delega en el repositorio', async () => {
    const condiciones = [
      { id: 'c1', nombre: 'Ayuno', tipo: null, descripcion: null },
    ];
    const { service } = buildService(
      buildRepository({
        listarCondiciones: vi.fn().mockResolvedValue(condiciones),
      }),
    );

    await expect(service.listarCondiciones()).resolves.toEqual(condiciones);
  });
});

/**
 * Error de Postgres envuelto en dos niveles de `cause`, como lo reportan drizzle
 * y el driver `pg`: el `code` y el `constraint` no estan en el error externo.
 */
function errorDe(codigo: string, constraint: string): Error {
  const interno = new Error(constraint) as Error & {
    code: string;
    constraint: string;
  };
  interno.code = codigo;
  interno.constraint = constraint;

  return new Error('fallo', { cause: new Error('-/-', { cause: interno }) });
}
