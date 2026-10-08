import { mkdir, rm, writeFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';

import { createHospitalService } from '../src/modules/hospital/hospital.service.js';
import type {
  HospitalBasico,
  HospitalRepository,
} from '../src/modules/hospital/hospital.repository.js';

// Aisla el disco: el directorio de uploads se fija y el fs queda mockeado.
vi.mock('../src/env.js', () => ({
  env: {
    port: 0,
    corsOrigins: [],
    databaseUrl: '',
    jwtSecret: '',
    jwtExpiresIn: '',
    uploadsDir: '__upload_logos__',
  },
}));

vi.mock('node:fs/promises', () => ({
  mkdir: vi.fn().mockResolvedValue(undefined),
  writeFile: vi.fn().mockResolvedValue(undefined),
  rm: vi.fn().mockResolvedValue(undefined),
}));

const HOSPITAL = '11111111-1111-4111-8111-111111111111';

const HOSPITALES: HospitalBasico[] = [
  {
    id: HOSPITAL,
    nombre: 'Hospital Central',
    cuit: '30-11111111-1',
    telefono: null,
    email: null,
    direccion: null,
    ciudad: null,
    provincia: null,
    minutosTolerancia: 0,
    logoUrl: '/logos/11111111-1111-4111-8111-111111111111.png',
    fechaBaja: null,
  },
  {
    id: 'h2',
    nombre: 'Sanatorio del Sur',
    cuit: '30-22222222-2',
    telefono: '+54 299 000-0000',
    email: 'contacto@sanatorio.example',
    direccion: 'Rivadavia 100',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
    minutosTolerancia: 15,
    logoUrl: '/logos/h2.png',
    fechaBaja: null,
  },
];

/** Buffer con la firma magica de un PNG (`\\x89PNG\\r\\n\\x1a\\n`). */
function bufferPng(): Buffer {
  return Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);
}

/** Error de Postgres (23505) tal como lo ve el mapeo de `lib/pg-error`. */
function violacionUnica(constraint: string): {
  code: string;
  constraint: string;
} {
  return { code: '23505', constraint };
}

function buildRepository(
  overrides: Partial<HospitalRepository> = {},
): HospitalRepository {
  return {
    listarPorIds: vi.fn().mockResolvedValue([]),
    listar: vi.fn().mockResolvedValue(HOSPITALES),
    crear: vi.fn().mockResolvedValue({ id: HOSPITAL }),
    actualizar: vi.fn().mockResolvedValue(true),
    obtenerConfiguracion: vi
      .fn()
      .mockResolvedValue({ id: HOSPITAL, minutosTolerancia: 30 }),
    actualizarConfiguracion: vi.fn().mockResolvedValue(true),
    marcarBaja: vi.fn().mockResolvedValue(true),
    reactivar: vi.fn().mockResolvedValue(true),
    existeActivo: vi.fn().mockResolvedValue(false),
    ...overrides,
  };
}

describe('createHospitalService.listar', () => {
  it('pagina en memoria sobre el listado filtrado', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    const resultado = await service.listar({
      pagina: 2,
      porPagina: 1,
      estado: 'activos',
    });

    expect(repository.listar).toHaveBeenCalledWith({
      q: undefined,
      estado: 'activos',
    });
    expect(resultado.total).toBe(2);
    expect(resultado.items).toEqual([HOSPITALES[1]]);
  });

  it('delega el filtro de texto y estado al repository', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await service.listar({
      pagina: 1,
      porPagina: 20,
      q: 'Neuquen',
      estado: 'baja',
    });

    expect(repository.listar).toHaveBeenCalledWith({
      q: 'Neuquen',
      estado: 'baja',
    });
  });

  it('devuelve la fila completa del hospital (incluye tolerancia)', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    const resultado = await service.listar({
      pagina: 1,
      porPagina: 20,
      estado: 'todos',
    });

    expect(resultado.items[0]).toEqual(HOSPITALES[0]);
  });
});

describe('createHospitalService.reactivar', () => {
  it('409 cuando el hospital ya está activo', async () => {
    const repository = buildRepository({
      existeActivo: vi.fn().mockResolvedValue(true),
    });
    const service = createHospitalService({ repository });

    await expect(service.reactivar(HOSPITAL)).rejects.toMatchObject({
      status: 409,
      code: 'HOSPITAL_ACTIVO',
    });
    expect(repository.reactivar).not.toHaveBeenCalled();
  });

  it('404 cuando el hospital no existe', async () => {
    const repository = buildRepository({
      reactivar: vi.fn().mockResolvedValue(false),
    });
    const service = createHospitalService({ repository });

    await expect(service.reactivar(HOSPITAL)).rejects.toMatchObject({
      status: 404,
      code: 'HOSPITAL_NO_ENCONTRADO',
    });
  });

  it('limpia la fecha de baja cuando el hospital está dado de baja', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await expect(service.reactivar(HOSPITAL)).resolves.toBeUndefined();
    expect(repository.reactivar).toHaveBeenCalledWith(HOSPITAL);
  });
});

describe('createHospitalService.crear', () => {
  it('delega el input y devuelve el id del hospital', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    const input = {
      nombre: 'Clínica del Valle',
      cuit: '30-33333333-3',
      minutosTolerancia: 0,
    };
    const resultado = await service.crear(input);

    expect(resultado).toEqual({ id: HOSPITAL });
    expect(repository.crear).toHaveBeenCalledWith(input);
  });

  it('409 HOSPITAL_DUPLICADO cuando el nombre ya existe', async () => {
    const repository = buildRepository({
      crear: vi
        .fn()
        .mockRejectedValue(violacionUnica('hospital_nombre_unique')),
    });
    const service = createHospitalService({ repository });

    await expect(
      service.crear({
        nombre: 'Hospital Central',
        cuit: '30-99999999-9',
        minutosTolerancia: 0,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'HOSPITAL_DUPLICADO' });
  });

  it('409 HOSPITAL_DUPLICADO cuando el CUIT ya existe', async () => {
    const repository = buildRepository({
      crear: vi.fn().mockRejectedValue(violacionUnica('hospital_cuit_unique')),
    });
    const service = createHospitalService({ repository });

    await expect(
      service.crear({
        nombre: 'Otro hospital',
        cuit: '30-11111111-1',
        minutosTolerancia: 0,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'HOSPITAL_DUPLICADO' });
  });

  it('propaga errores que no son de unicidad', async () => {
    const repository = buildRepository({
      crear: vi.fn().mockRejectedValue(new Error('db caida')),
    });
    const service = createHospitalService({ repository });

    await expect(
      service.crear({
        nombre: 'Hospital',
        cuit: '30-44444444-4',
        minutosTolerancia: 0,
      }),
    ).rejects.toThrow('db caida');
  });
});

describe('createHospitalService.actualizar', () => {
  it('delega los campos presentes y no lanza', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await service.actualizar(HOSPITAL, { telefono: '+54 299 123-4567' });

    expect(repository.actualizar).toHaveBeenCalledWith(HOSPITAL, {
      telefono: '+54 299 123-4567',
    });
  });

  it('404 cuando el repo no actualiza (hospital inexistente o dado de baja)', async () => {
    const repository = buildRepository({
      actualizar: vi.fn().mockResolvedValue(false),
    });
    const service = createHospitalService({ repository });

    await expect(
      service.actualizar(HOSPITAL, { nombre: 'Nuevo nombre' }),
    ).rejects.toMatchObject({ status: 404, code: 'HOSPITAL_NO_ENCONTRADO' });
  });

  it('409 HOSPITAL_DUPLICADO cuando el nuevo nombre ya existe', async () => {
    const repository = buildRepository({
      actualizar: vi
        .fn()
        .mockRejectedValue(violacionUnica('hospital_nombre_unique')),
    });
    const service = createHospitalService({ repository });

    await expect(
      service.actualizar(HOSPITAL, { nombre: 'Hospital Central' }),
    ).rejects.toMatchObject({ status: 409, code: 'HOSPITAL_DUPLICADO' });
  });
});

describe('createHospitalService.darDeBaja', () => {
  it('delega la baja y no lanza', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await service.darDeBaja(HOSPITAL);

    expect(repository.marcarBaja).toHaveBeenCalledWith(HOSPITAL);
  });

  it('404 cuando el hospital no está activo (no existe o ya está de baja)', async () => {
    const repository = buildRepository({
      marcarBaja: vi.fn().mockResolvedValue(false),
    });
    const service = createHospitalService({ repository });

    await expect(service.darDeBaja(HOSPITAL)).rejects.toMatchObject({
      status: 404,
      code: 'HOSPITAL_NO_ENCONTRADO',
    });
  });
});

describe('createHospitalService.obtenerConfiguracion', () => {
  it('delega y devuelve la tolerancia actual', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    const configuracion = await service.obtenerConfiguracion(HOSPITAL);

    expect(configuracion).toEqual({ id: HOSPITAL, minutosTolerancia: 30 });
    expect(repository.obtenerConfiguracion).toHaveBeenCalledWith(HOSPITAL);
  });

  it('devuelve 0 cuando el hospital no tiene tolerancia configurada', async () => {
    const repository = buildRepository({
      obtenerConfiguracion: vi
        .fn()
        .mockResolvedValue({ id: HOSPITAL, minutosTolerancia: 0 }),
    });
    const service = createHospitalService({ repository });

    await expect(service.obtenerConfiguracion(HOSPITAL)).resolves.toEqual({
      id: HOSPITAL,
      minutosTolerancia: 0,
    });
  });

  it('404 cuando el repo no encuentra el hospital', async () => {
    const repository = buildRepository({
      obtenerConfiguracion: vi.fn().mockResolvedValue(undefined),
    });
    const service = createHospitalService({ repository });

    await expect(service.obtenerConfiguracion(HOSPITAL)).rejects.toMatchObject({
      status: 404,
      code: 'HOSPITAL_NO_ENCONTRADO',
    });
  });
});

describe('createHospitalService.actualizarConfiguracion', () => {
  it('delega los minutos de tolerancia', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await service.actualizarConfiguracion(HOSPITAL, {
      minutosTolerancia: 45,
    });

    expect(repository.actualizarConfiguracion).toHaveBeenCalledWith(HOSPITAL, {
      minutosTolerancia: 45,
    });
  });

  it('404 cuando el repo no actualiza (hospital inexistente o dado de baja)', async () => {
    const repository = buildRepository({
      actualizarConfiguracion: vi.fn().mockResolvedValue(false),
    });
    const service = createHospitalService({ repository });

    await expect(
      service.actualizarConfiguracion(HOSPITAL, { minutosTolerancia: 45 }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'HOSPITAL_NO_ENCONTRADO',
    });
    expect(repository.actualizarConfiguracion).toHaveBeenCalledWith(HOSPITAL, {
      minutosTolerancia: 45,
    });
  });
});

describe('createHospitalService.guardarLogo', () => {
  it('guarda el buffer como `{id}.png` en el dir de uploads', async () => {
    const repository = buildRepository({
      existeActivo: vi.fn().mockResolvedValue(true),
    });
    const service = createHospitalService({ repository });
    const buffer = bufferPng();

    await service.guardarLogo(HOSPITAL, buffer);

    expect(repository.existeActivo).toHaveBeenCalledWith(HOSPITAL);
    expect(mkdir).toHaveBeenCalledWith(
      expect.stringContaining('__upload_logos__'),
      { recursive: true },
    );
    expect(writeFile).toHaveBeenCalledWith(
      expect.stringContaining(`${HOSPITAL}.png`),
      buffer,
    );
  });

  it('404 cuando el hospital no está activo', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await expect(
      service.guardarLogo(HOSPITAL, bufferPng()),
    ).rejects.toMatchObject({
      status: 404,
      code: 'HOSPITAL_NO_ENCONTRADO',
    });
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('400 cuando el buffer no es un PNG', async () => {
    const repository = buildRepository({
      existeActivo: vi.fn().mockResolvedValue(true),
    });
    const service = createHospitalService({ repository });

    await expect(
      service.guardarLogo(HOSPITAL, Buffer.from('esto no es un png')),
    ).rejects.toMatchObject({
      status: 400,
      code: 'FORMATO_INVALIDO',
    });
    expect(writeFile).not.toHaveBeenCalled();
  });
});

describe('createHospitalService.eliminarLogo', () => {
  it('borra `{id}.png` sin fallar si no existe', async () => {
    const repository = buildRepository({
      existeActivo: vi.fn().mockResolvedValue(true),
    });
    const service = createHospitalService({ repository });

    await service.eliminarLogo(HOSPITAL);

    expect(rm).toHaveBeenCalledWith(
      expect.stringContaining(`${HOSPITAL}.png`),
      { force: true },
    );
  });

  it('404 cuando el hospital no está activo', async () => {
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await expect(service.eliminarLogo(HOSPITAL)).rejects.toMatchObject({
      status: 404,
      code: 'HOSPITAL_NO_ENCONTRADO',
    });
    expect(rm).not.toHaveBeenCalled();
  });
});

describe('createHospitalService.actualizar (logo)', () => {
  it('no toca el archivo del logo al cambiar el CUIT', async () => {
    // El logo se nombra `{id}.png`, que no depende del CUIT: editar el CUIT
    // no renombra ni borra nada.
    const repository = buildRepository();
    const service = createHospitalService({ repository });

    await service.actualizar(HOSPITAL, {
      cuit: '30111111118',
      nombre: 'Hospital Central',
    });

    expect(repository.actualizar).toHaveBeenCalledWith(HOSPITAL, {
      cuit: '30111111118',
      nombre: 'Hospital Central',
    });
    expect(rm).not.toHaveBeenCalled();
  });
});
