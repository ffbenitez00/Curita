import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import type {
  AuditoriaListada,
  AuditoriaRepository,
} from '../src/modules/auditoria/auditoria.repository.js';
import {
  createAuditoriaService,
  redactarDatos,
} from '../src/modules/auditoria/auditoria.service.js';

const EVENTO: AuditoriaListada = {
  id: 'a1',
  fechaAlta: new Date('2026-01-01T00:00:00Z'),
  idUsuario: 'u1',
  usuarioNombre: 'Ana',
  usuarioApellido: 'Pérez',
  idHospital: 'h1',
  hospitalNombre: 'Hospital Norte',
  rol: 'MEDICO',
  modulo: 'estudios',
  accion: 'crear',
  entidad: 'estudio',
  idEntidad: 'e1',
  descripcion: 'Creó un estudio.',
  datos: null,
  ip: '127.0.0.1',
  userAgent: 'vitest',
};

function buildRepository(
  overrides: Partial<AuditoriaRepository> = {},
): AuditoriaRepository {
  return {
    registrar: vi.fn().mockResolvedValue(undefined),
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtener: vi.fn().mockResolvedValue(EVENTO),
    ...overrides,
  };
}

function actor(overrides: Partial<ActorHospital> = {}): ActorHospital {
  return {
    usuarioId: 'u1',
    idPersona: 'p1',
    roles: ['HOSPITAL_ADMIN'],
    rolesGlobal: [],
    idHospitalActivo: 'h1',
    ...overrides,
  };
}

describe('createAuditoriaService.registrar', () => {
  it('redacta secretos anidados y recorta cadenas antes de persistir', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await service.registrar({
      idUsuario: 'u1',
      idHospital: 'h1',
      rol: 'MEDICO',
      modulo: 'usuarios',
      accion: 'actualizar',
      entidad: 'usuario',
      idEntidad: 'u2',
      descripcion: 'Actualizó un usuario.',
      datos: {
        email: 'ana@example.com',
        password: 'secreto',
        nested: { token: 'abc', visible: 'ok' },
        contenido: 'base64...',
        textoLargo: 'x'.repeat(600),
      },
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });

    const guardado = vi.mocked(repository.registrar).mock.calls[0][0];
    expect(guardado.datos).toEqual({
      email: 'ana@example.com',
      password: '[redactado]',
      nested: { token: '[redactado]', visible: 'ok' },
      contenido: '[redactado]',
      textoLargo: `${'x'.repeat(499)}…`,
    });
  });

  it('limita la descripcion y los datos a los tamanos de la tabla', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await service.registrar({
      idUsuario: null,
      idHospital: null,
      rol: null,
      modulo: 'm'.repeat(60),
      accion: 'a'.repeat(60),
      entidad: 'e'.repeat(120),
      idEntidad: 'i'.repeat(120),
      descripcion: 'd'.repeat(1100),
      datos: null,
      ip: 'i'.repeat(70),
      userAgent: 'u'.repeat(600),
    });

    const guardado = vi.mocked(repository.registrar).mock.calls[0][0];
    expect(guardado.modulo).toHaveLength(50);
    expect(guardado.accion).toHaveLength(50);
    expect(guardado.entidad).toHaveLength(100);
    expect(guardado.idEntidad).toHaveLength(100);
    expect(guardado.descripcion).toHaveLength(1000);
    expect(guardado.ip).toHaveLength(64);
    expect(guardado.userAgent).toHaveLength(512);
  });
});

describe('redactarDatos', () => {
  it('recorta estructuras demasiado profundas y arreglos extensos', () => {
    const datos = redactarDatos({
      lista: Array.from({ length: 60 }, (_, indice) => indice),
      nivel: { a: { b: { c: { d: { e: { f: 'final' } } } } } },
    }) as Record<string, unknown>;

    expect(datos.lista).toHaveLength(50);
    expect(JSON.stringify(datos)).toContain('[recortado]');
  });
});

describe('createAuditoriaService.listar', () => {
  it('un administrador de hospital queda acotado a su hospital', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await service.listar(actor(), { limit: 20, offset: 0 });

    expect(repository.listar).toHaveBeenCalledWith({
      idHospitalScope: 'h1',
      limit: 20,
      offset: 0,
    });
  });

  it('un SUPER_ADMIN global consulta sin alcance', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await service.listar(
      actor({ roles: ['SUPER_ADMIN'], rolesGlobal: ['SUPER_ADMIN'] }),
      { limit: 20, offset: 0 },
    );

    expect(repository.listar).toHaveBeenCalledWith({
      idHospitalScope: null,
      limit: 20,
      offset: 0,
    });
  });

  it('un AUDITOR global consulta sin alcance', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await service.listar(
      actor({ roles: ['AUDITOR'], rolesGlobal: ['AUDITOR'] }),
      { limit: 20, offset: 0 },
    );

    expect(repository.listar).toHaveBeenCalledWith({
      idHospitalScope: null,
      limit: 20,
      offset: 0,
    });
  });

  it('un actor sin hospital no puede consultar', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await expect(
      service.listar(actor({ idHospitalActivo: null }), {
        limit: 20,
        offset: 0,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });

    expect(repository.listar).not.toHaveBeenCalled();
  });
});

describe('createAuditoriaService.obtener', () => {
  it('devuelve el evento al administrador del mismo hospital', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await expect(service.obtener(actor(), 'a1')).resolves.toEqual(EVENTO);
  });

  it('oculta el evento de otro hospital con 404', async () => {
    const repository = buildRepository();
    const service = createAuditoriaService({ repository });

    await expect(
      service.obtener(actor({ idHospitalActivo: 'h2' }), 'a1'),
    ).rejects.toMatchObject({ status: 404, code: 'AUDITORIA_NO_ENCONTRADA' });
  });

  it('oculta eventos globales a un administrador de hospital', async () => {
    const repository = buildRepository({
      obtener: vi.fn().mockResolvedValue({ ...EVENTO, idHospital: null }),
    });
    const service = createAuditoriaService({ repository });

    await expect(service.obtener(actor(), 'a1')).rejects.toMatchObject({
      status: 404,
      code: 'AUDITORIA_NO_ENCONTRADA',
    });
  });

  it('devuelve 404 si el evento no existe', async () => {
    const repository = buildRepository({
      obtener: vi.fn().mockResolvedValue(undefined),
    });
    const service = createAuditoriaService({ repository });

    await expect(service.obtener(actor(), 'a1')).rejects.toMatchObject({
      status: 404,
      code: 'AUDITORIA_NO_ENCONTRADA',
    });
  });
});
