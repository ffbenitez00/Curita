import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import type {
  ArchivoSubido,
  EstudioArchivos,
} from '../src/modules/estudio/estudio.archivos.js';
import type {
  EstadoEstudioActual,
  EstudioDetalle,
  EstudioRepository,
} from '../src/modules/estudio/estudio.repository.js';
import { createEstudioService } from '../src/modules/estudio/estudio.service.js';

const ESTUDIO_BASE: EstudioDetalle = {
  id: 'e1',
  idPaciente: 'p1',
  idHospital: null,
  descripcion: 'Hemograma',
  fechaEstudio: null,
  observaciones: null,
  adjuntoUrl: null,
  fechaAlta: new Date('2026-01-01T00:00:00Z'),
  pacienteNombre: 'Ana',
  pacienteApellido: 'Pérez',
  pacienteNumeroDocumento: 12345678,
  estado: 'pendiente',
  numeroEstado: 1,
  cantidadAdjuntos: 0,
  condiciones: [],
  adjuntos: [],
  historial: [],
};

function buildRepository(
  overrides: Partial<EstudioRepository> = {},
): EstudioRepository {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    crear: vi.fn().mockResolvedValue({ id: 'e1' }),
    obtener: vi.fn().mockResolvedValue(ESTUDIO_BASE),
    actualizar: vi.fn().mockResolvedValue({ id: 'e1', clavesEliminadas: [] }),
    darDeBaja: vi.fn().mockResolvedValue({ claves: [] }),
    registrarEstado: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'en_revision',
      idUsuario: 'u1',
      observacion: null,
      fecha: new Date('2026-01-01T00:00:00Z'),
    }),
    obtenerEstadoActual: vi.fn().mockResolvedValue(undefined),
    condicionesInvalidas: vi.fn().mockResolvedValue([]),
    listarCondicionesActivas: vi.fn().mockResolvedValue([]),
    obtenerAdjunto: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function buildArchivos(
  overrides: Partial<EstudioArchivos> = {},
): EstudioArchivos {
  return {
    guardar: vi.fn().mockResolvedValue([
      {
        clave: 'clave-1',
        nombreOriginal: 'estudio.pdf',
        mime: 'application/pdf',
        tamano: 1024,
      },
    ]),
    eliminar: vi.fn().mockResolvedValue(undefined),
    ruta: vi.fn().mockReturnValue('/privado/estudios/clave-1.pdf'),
    ...overrides,
  };
}

function buildService(
  repository = buildRepository(),
  archivos = buildArchivos(),
) {
  return {
    service: createEstudioService({ repository, archivos }),
    repository,
    archivos,
  };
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
  observacion: null,
  fecha: new Date('2026-01-01T00:00:00Z'),
};

function archivo(size = 1024): ArchivoSubido {
  return {
    path: 'C:/tmp/estudio.pdf',
    originalname: 'estudio.pdf',
    size,
    mimetype: 'application/pdf',
  };
}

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

describe('createEstudioService.crear (paciente y archivos)', () => {
  const body = {
    idPaciente: 'otro',
    descripcion: 'Hemograma',
    adjuntoUrl: null,
    idCondiciones: ['c1'],
  };

  it('un PACIENTE solo crea estudios a su nombre y sin hospital', async () => {
    const { service, repository } = buildService();

    await service.crear(
      actor({ roles: ['PACIENTE'], rolesGlobal: [], idPersona: 'p1' }),
      body,
      [archivo()],
    );

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        idPaciente: 'p1',
        idHospital: null,
        adjuntos: [expect.objectContaining({ clave: 'clave-1', tamano: 1024 })],
      }),
    );
  });

  it('un PACIENTE no puede crear un estudio sin archivos', async () => {
    const { service, repository, archivos } = buildService();

    await expect(
      service.crear(
        actor({ roles: ['PACIENTE'], rolesGlobal: [], idPersona: 'p1' }),
        body,
      ),
    ).rejects.toMatchObject({ status: 400, code: 'ARCHIVO_REQUERIDO' });

    expect(repository.crear).not.toHaveBeenCalled();
    expect(archivos.guardar).not.toHaveBeenCalled();
  });

  it('rechaza mas de 10 archivos en una carga', async () => {
    const { service } = buildService();

    await expect(
      service.crear(
        actor(),
        body,
        Array.from({ length: 11 }, () => archivo()),
      ),
    ).rejects.toMatchObject({ status: 400, code: 'ARCHIVOS_DEMASIADOS' });
  });

  it('rechaza un archivo de mas de 20 MB', async () => {
    const { service } = buildService();

    await expect(
      service.crear(actor(), body, [archivo(20 * 1024 * 1024 + 1)]),
    ).rejects.toMatchObject({ status: 400, code: 'ARCHIVO_TAMANO' });
  });

  it('rechaza un estudio de mas de 50 MB acumulados', async () => {
    const { service } = buildService();

    await expect(
      service.crear(
        actor(),
        body,
        Array.from({ length: 3 }, () => archivo(20 * 1024 * 1024)),
      ),
    ).rejects.toMatchObject({ status: 400, code: 'ESTUDIO_TAMANO' });
  });

  it('si el repositorio falla, elimina los archivos ya guardados', async () => {
    const repository = buildRepository({
      crear: vi.fn().mockRejectedValue(new Error('boom')),
    });
    const { service, archivos } = buildService(repository);

    await expect(service.crear(actor(), body, [archivo()])).rejects.toThrow(
      'boom',
    );

    expect(archivos.eliminar).toHaveBeenCalledWith(['clave-1']);
  });
});

describe('createEstudioService.actualizar y eliminar', () => {
  const ADJUNTO = {
    id: 'ad-1',
    nombreOriginal: 'estudio.pdf',
    mime: 'application/pdf',
    tamano: 1024,
    fechaAlta: new Date('2026-01-01T00:00:00Z'),
  };

  function estudio(overrides: Partial<EstudioDetalle> = {}): EstudioDetalle {
    return {
      ...ESTUDIO_BASE,
      adjuntos: [ADJUNTO],
      cantidadAdjuntos: 1,
      ...overrides,
    };
  }

  function owner(overrides: Partial<ActorHospital> = {}): ActorHospital {
    return actor({
      roles: ['PACIENTE'],
      rolesGlobal: [],
      idPersona: 'p1',
      ...overrides,
    });
  }

  it('un PACIENTE solo edita un estudio propio y pendiente', async () => {
    const { service, repository } = buildService(
      buildRepository({ obtener: vi.fn().mockResolvedValue(estudio()) }),
    );

    await service.actualizar(owner(), 'e1', {
      descripcion: 'Hemograma nuevo',
      idsAdjuntosEliminar: [],
    });

    expect(repository.actualizar).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'e1', descripcion: 'Hemograma nuevo' }),
    );
  });

  it('oculta el estudio de otro paciente al editar', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtener: vi.fn().mockResolvedValue(estudio({ idPaciente: 'p2' })),
      }),
    );

    await expect(
      service.actualizar(owner(), 'e1', {
        descripcion: 'x',
        idsAdjuntosEliminar: [],
      }),
    ).rejects.toMatchObject({ status: 404, code: 'ESTUDIO_NO_ENCONTRADO' });

    expect(repository.actualizar).not.toHaveBeenCalled();
  });

  it('no deja editar un estudio que ya no esta pendiente', async () => {
    const { service } = buildService(
      buildRepository({
        obtener: vi.fn().mockResolvedValue(estudio({ estado: 'en_revision' })),
      }),
    );

    await expect(
      service.actualizar(owner(), 'e1', {
        descripcion: 'x',
        idsAdjuntosEliminar: [],
      }),
    ).rejects.toMatchObject({ status: 409, code: 'ESTUDIO_NO_EDITABLE' });
  });

  it('permite un PATCH con solo archivos nuevos', async () => {
    const { service, repository, archivos } = buildService(
      buildRepository({ obtener: vi.fn().mockResolvedValue(estudio()) }),
    );

    await service.actualizar(owner(), 'e1', { idsAdjuntosEliminar: [] }, [
      archivo(),
    ]);

    expect(archivos.guardar).toHaveBeenCalledWith([archivo()]);
    expect(repository.actualizar).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'e1',
        adjuntosAgregar: [expect.objectContaining({ clave: 'clave-1' })],
      }),
    );
  });

  it('rechaza un PATCH sin campos ni archivos', async () => {
    const { service } = buildService(
      buildRepository({ obtener: vi.fn().mockResolvedValue(estudio()) }),
    );

    await expect(
      service.actualizar(owner(), 'e1', { idsAdjuntosEliminar: [] }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'SIN_CAMBIOS',
    });
  });

  it('no permite quitar un adjunto de otro estudio', async () => {
    const { service } = buildService(
      buildRepository({ obtener: vi.fn().mockResolvedValue(estudio()) }),
    );

    await expect(
      service.actualizar(owner(), 'e1', {
        idsAdjuntosEliminar: ['ad-ajeno'],
      }),
    ).rejects.toMatchObject({ status: 400, code: 'ADJUNTO_INVALIDO' });
  });

  it('no permite que un estudio quede sin archivos', async () => {
    const { service } = buildService(
      buildRepository({ obtener: vi.fn().mockResolvedValue(estudio()) }),
    );

    await expect(
      service.actualizar(owner(), 'e1', {
        idsAdjuntosEliminar: ['ad-1'],
      }),
    ).rejects.toMatchObject({ status: 400, code: 'ARCHIVO_REQUERIDO' });
  });

  it('elimina solo estudios propios y pendientes', async () => {
    const { service, repository, archivos } = buildService(
      buildRepository({
        obtener: vi.fn().mockResolvedValue(estudio()),
        darDeBaja: vi.fn().mockResolvedValue({ claves: ['clave-1'] }),
      }),
    );

    await service.eliminar(owner(), 'e1');

    expect(repository.darDeBaja).toHaveBeenCalledWith('e1');
    expect(archivos.eliminar).toHaveBeenCalledWith(['clave-1']);
  });

  it('no deja eliminar un estudio aceptado', async () => {
    const { service } = buildService(
      buildRepository({
        obtener: vi.fn().mockResolvedValue(estudio({ estado: 'aceptado' })),
      }),
    );

    await expect(service.eliminar(owner(), 'e1')).rejects.toMatchObject({
      status: 409,
      code: 'ESTUDIO_NO_EDITABLE',
    });
  });
});

describe('createEstudioService.descargarAdjunto', () => {
  const ADJUNTO = {
    clave: 'clave-1',
    nombreOriginal: 'estudio.pdf',
    mime: 'application/pdf',
    tamano: 1024,
  };

  it('resuelve la ruta privada para un archivo del estudio', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerAdjunto: vi.fn().mockResolvedValue(ADJUNTO),
      }),
    );

    await expect(
      service.descargarAdjunto(actor(), 'e1', 'ad-1'),
    ).resolves.toEqual({
      ruta: '/privado/estudios/clave-1.pdf',
      nombreOriginal: 'estudio.pdf',
      mime: 'application/pdf',
      tamano: 1024,
    });
  });

  it('oculta los archivos de estudios de otro paciente', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtener: vi.fn().mockResolvedValue({
          ...ESTUDIO_BASE,
          idPaciente: 'p2',
        }),
      }),
    );

    await expect(
      service.descargarAdjunto(
        actor({ roles: ['PACIENTE'], rolesGlobal: [], idPersona: 'p1' }),
        'e1',
        'ad-1',
      ),
    ).rejects.toMatchObject({ status: 404, code: 'ESTUDIO_NO_ENCONTRADO' });

    expect(repository.obtenerAdjunto).not.toHaveBeenCalled();
  });

  it('devuelve 404 si el adjunto no pertenece al estudio', async () => {
    const { service } = buildService(
      buildRepository({ obtenerAdjunto: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.descargarAdjunto(actor(), 'e1', 'ad-1'),
    ).rejects.toMatchObject({ status: 404, code: 'ADJUNTO_NO_ENCONTRADO' });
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
      observacion: null,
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

  it('deja rechazar un estudio en revision', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue({
          ...ESTADO_PENDIENTE,
          numero: 2,
          estado: 'en_revision',
        }),
        registrarEstado: vi.fn().mockResolvedValue({
          numero: 3,
          estado: 'rechazado',
          idUsuario: 'u1',
          observacion: 'No se lee',
          fecha: new Date('2026-01-01T00:00:00Z'),
        }),
      }),
    );

    const resultado = await service.registrarEstado({
      idEstudio: 'e1',
      estado: 'rechazado',
      idUsuario: 'u1',
      observacion: 'No se lee',
    });

    expect(repository.registrarEstado).toHaveBeenCalledWith({
      idEstudio: 'e1',
      idUsuario: 'u1',
      estado: 'rechazado',
      observacion: 'No se lee',
    });
    expect(resultado.estado).toBe('rechazado');
  });

  it('no deja volver a cambiar un estudio rechazado', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue({
          ...ESTADO_PENDIENTE,
          numero: 3,
          estado: 'rechazado',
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
      observacion: null,
      fecha: new Date('2026-02-01T00:00:00Z'),
    };
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(vigente),
      }),
    );

    await expect(service.obtenerEstadoActual(actor(), 'e1')).resolves.toEqual(
      vigente,
    );
  });

  it('devuelve 404 si el estudio no existe', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(undefined),
      }),
    );

    await expect(
      service.obtenerEstadoActual(actor(), 'e1'),
    ).rejects.toMatchObject({
      status: 404,
      code: 'ESTUDIO_NO_ENCONTRADO',
    });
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
