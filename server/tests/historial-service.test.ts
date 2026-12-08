import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import type {
  HistorialPaciente,
  HistorialRepository,
} from '../src/modules/historial/historial.repository.js';
import { createHistorialService } from '../src/modules/historial/historial.service.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const ID_PERSONA = '22222222-2222-4222-8222-222222222222';

const HISTORIAL: HistorialPaciente = {
  alcance: 'clinico',
  paciente: {
    idPersona: ID_PERSONA,
    nombre: 'Ana',
    apellido: 'Pérez',
    numeroDocumento: 30111222,
    fechaNacimiento: '1988-04-12',
    sexo: 'Femenino',
    telefono: null,
    email: null,
    domicilio: null,
    obraSocial: null,
    fechaAltaPaciente: new Date('2024-01-01T00:00:00.000Z'),
  },
  turnos: [],
  condiciones: [],
  estudios: [],
  recetas: [],
};

function actor(overrides: Partial<ActorHospital> = {}): ActorHospital {
  return {
    usuarioId: 'u1',
    idPersona: 'p9',
    roles: ['MEDICO'],
    rolesGlobal: [],
    idHospitalActivo: HOSPITAL,
    ...overrides,
  };
}

function buildRepository(
  overrides: Partial<HistorialRepository> = {},
): HistorialRepository {
  return {
    tieneTurnoHabilitante: vi.fn().mockResolvedValue(true),
    obtener: vi.fn().mockResolvedValue(HISTORIAL),
    ...overrides,
  };
}

function buildService(repository = buildRepository()) {
  return { service: createHistorialService({ repository }), repository };
}

describe('createHistorialService.obtener', () => {
  it('devuelve el historial clinico cuando el paciente esta recepcionado', async () => {
    const { service, repository } = buildService();

    await expect(service.obtener(actor(), 'p1')).resolves.toEqual(HISTORIAL);

    expect(repository.tieneTurnoHabilitante).toHaveBeenCalledWith(
      'p1',
      HOSPITAL,
    );
    expect(repository.obtener).toHaveBeenCalledWith('p1', 'clinico');
  });

  it('403 si el actor no tiene hospital activo', async () => {
    const { service, repository } = buildService();

    await expect(
      service.obtener(actor({ idHospitalActivo: null }), 'p1'),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });

    expect(repository.obtener).not.toHaveBeenCalled();
  });

  it('403 si el paciente no tiene turno recepcionado en el hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        tieneTurnoHabilitante: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(service.obtener(actor(), 'p1')).rejects.toMatchObject({
      status: 403,
      code: 'HISTORIAL_NO_HABILITADO',
    });

    expect(repository.obtener).not.toHaveBeenCalled();
  });

  it('403 si un rol asistencial pide alcance completo', async () => {
    const { service, repository } = buildService();

    await expect(
      service.obtener(actor(), 'p1', 'completo'),
    ).rejects.toMatchObject({ status: 403, code: 'ALCANCE_NO_PERMITIDO' });

    expect(repository.tieneTurnoHabilitante).not.toHaveBeenCalled();
    expect(repository.obtener).not.toHaveBeenCalled();
  });

  it('404 si el paciente no existe o no esta activo', async () => {
    const { service } = buildService(
      buildRepository({
        obtener: vi.fn().mockResolvedValue(undefined),
      }),
    );

    await expect(service.obtener(actor(), 'p1')).rejects.toMatchObject({
      status: 404,
      code: 'PACIENTE_NO_ENCONTRADO',
    });
  });

  it('admin de hospital no pasa por el gate y puede pedir alcance completo', async () => {
    const { service, repository } = buildService();

    await expect(
      service.obtener(
        actor({
          roles: ['HOSPITAL_ADMIN'],
          idHospitalActivo: null,
        }),
        'p1',
        'completo',
      ),
    ).resolves.toEqual(HISTORIAL);

    expect(repository.tieneTurnoHabilitante).not.toHaveBeenCalled();
    expect(repository.obtener).toHaveBeenCalledWith('p1', 'completo');
  });

  it('super admin global no pasa por el gate', async () => {
    const { service, repository } = buildService();

    await expect(
      service.obtener(
        actor({
          roles: ['SUPER_ADMIN'],
          rolesGlobal: ['SUPER_ADMIN'],
          idHospitalActivo: null,
        }),
        'p1',
      ),
    ).resolves.toEqual(HISTORIAL);

    expect(repository.tieneTurnoHabilitante).not.toHaveBeenCalled();
    expect(repository.obtener).toHaveBeenCalledWith('p1', 'clinico');
  });
});

describe('createHistorialService.obtenerPropio', () => {
  it('usa el idPersona del actor y siempre pide alcance clinico', async () => {
    const { service, repository } = buildService();

    await expect(
      service.obtenerPropio(
        actor({
          roles: ['PACIENTE'],
          rolesGlobal: ['PACIENTE'],
          idHospitalActivo: null,
          idPersona: ID_PERSONA,
        }),
      ),
    ).resolves.toEqual(HISTORIAL);

    expect(repository.tieneTurnoHabilitante).not.toHaveBeenCalled();
    expect(repository.obtener).toHaveBeenCalledWith(ID_PERSONA, 'clinico');
  });

  it('403 si el usuario paciente no tiene ficha de persona', async () => {
    const { service, repository } = buildService();

    await expect(
      service.obtenerPropio(actor({ roles: ['PACIENTE'], idPersona: null })),
    ).rejects.toMatchObject({ status: 403, code: 'PACIENTE_SIN_FICHA' });

    expect(repository.obtener).not.toHaveBeenCalled();
  });

  it('404 si la persona no tiene ficha de paciente activa', async () => {
    const { service } = buildService(
      buildRepository({
        obtener: vi.fn().mockResolvedValue(undefined),
      }),
    );

    await expect(
      service.obtenerPropio(actor({ roles: ['PACIENTE'], idPersona: 'p1' })),
    ).rejects.toMatchObject({
      status: 404,
      code: 'PACIENTE_NO_ENCONTRADO',
    });
  });
});
