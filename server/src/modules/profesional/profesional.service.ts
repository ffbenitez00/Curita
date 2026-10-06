import { AppError } from '../../lib/http-error.js';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type {
  CrearEspecialidadInput,
  EstadoAsignacion,
  ListarProfesionalInput,
  ProfesionalListado,
  ProfesionalRepository,
  RegistrarProfesionalInput,
  SubtipoProfesional,
} from './profesional.repository.js';
import type { CrearEspecialidadBody } from './profesional.schemas.js';

// Cada subtipo tiene su propio indice parcial de unicidad, asi que la misma
// matricula puede existir a la vez como medico y como enfermero.
const INDICE_MATRICULA: Record<SubtipoProfesional, string> = {
  medico: 'medico_numero_matricula_activo_idx',
  enfermero: 'enfermero_numero_matricula_activo_idx',
  farmaceuta: 'farmaceuta_numero_matricula_activo_idx',
};

// Nombres de constraints generados por drizzle en la migracion 0004.
const FK_PROFESIONAL: Record<SubtipoProfesional, string> = {
  medico: 'medico_id_persona_profesional_id_persona_fk',
  enfermero: 'enfermero_id_persona_profesional_id_persona_fk',
  farmaceuta: 'farmaceuta_id_persona_profesional_id_persona_fk',
};
// Reinscribir el mismo subtipo para la misma persona choca con la PK antes de
// llegar al indice de matricula.
const PK_SUBTIPO: Record<SubtipoProfesional, string> = {
  medico: 'medico_pkey',
  enfermero: 'enfermero_pkey',
  farmaceuta: 'farmaceuta_pkey',
};
const ETIQUETA_SUBTIPO: Record<SubtipoProfesional, string> = {
  medico: 'médico',
  enfermero: 'enfermero',
  farmaceuta: 'farmacéuta',
};
const FK_PERSONA_PROFESIONAL = 'profesional_id_persona_persona_id_fk';
const FK_ESPECIALIDAD =
  'medico_especialidad_id_especialidad_especialidad_id_fk';
const FK_MEDICO_ESPECIALIDAD =
  'medico_especialidad_id_persona_medico_id_persona_fk';
const INDICE_ESPECIALIDAD_NOMBRE = 'especialidad_nombre_activo_idx';

export type ListarProfesionalesResultado = {
  filas: ProfesionalListado[];
  total: number;
};

export type AsignarEspecialidadResultado = {
  idPersona: string;
  idEspecialidad: string;
  estado: EstadoAsignacion;
};

export interface ProfesionalService {
  listar(input: ListarProfesionalInput): Promise<ListarProfesionalesResultado>;
  registrarMedico(
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }>;
  registrarEnfermero(
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }>;
  registrarFarmaceuta(
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }>;
  asignarEspecialidad(input: {
    idPersona: string;
    idEspecialidad: string;
  }): Promise<AsignarEspecialidadResultado>;
  listarEspecialidades(): Promise<{ id: string; nombre: string }[]>;
  crearEspecialidad(input: CrearEspecialidadBody): Promise<{ id: string }>;
}

/**
 * Devuelve el `AppError` equivalente a una violacion de constraint conocida, o
 * `null` si el error no es de los que nos corresponde traducir. Devolver `null`
 * en vez de re-lanzar deja el error original intacto para el errorHandler.
 */
function traducirRegistro(
  error: unknown,
  subtipo: SubtipoProfesional,
): AppError | null {
  if (isUniqueViolation(error, PK_SUBTIPO[subtipo])) {
    return new AppError(
      409,
      'SUBTIPO_YA_REGISTRADO',
      `La persona ya está registrada como ${ETIQUETA_SUBTIPO[subtipo]}.`,
    );
  }

  if (isUniqueViolation(error, INDICE_MATRICULA[subtipo])) {
    return new AppError(
      409,
      'MATRICULA_DUPLICADA',
      'El número de matrícula ya está registrado.',
    );
  }

  // Saltea si la `persona` no existe: el insert en `profesional` revienta antes
  // que el del subtipo.
  if (
    isForeignKeyViolation(error, FK_PERSONA_PROFESIONAL) ||
    isForeignKeyViolation(error, FK_PROFESIONAL[subtipo])
  ) {
    return new AppError(
      400,
      'PERSONA_INVALIDA',
      'La persona indicada no existe.',
    );
  }

  if (isForeignKeyViolation(error, FK_ESPECIALIDAD)) {
    return new AppError(
      400,
      'ESPECIALIDAD_INVALIDA',
      'La especialidad indicada no existe.',
    );
  }

  return null;
}

/**
 * Envuelve la unidad de trabajo en una transaccion. El repositorio corre
 * sobre el executor que le pasa el runner, asi que la `persona`, el subtipo y
 * las especialidades se confirman o se deshacen juntos.
 */
export type ProfesionalTransactionRunner = <T>(
  fn: (repo: ProfesionalRepository) => Promise<T>,
) => Promise<T>;

export function createProfesionalService({
  repository,
  transaction,
}: {
  repository: ProfesionalRepository;
  /** Opcional para no atar los tests a una transaccion; sin ella no hay atomicidad. */
  transaction?: ProfesionalTransactionRunner;
}): ProfesionalService {
  const enTransaccion: ProfesionalTransactionRunner =
    transaction ?? ((fn) => fn(repository));

  async function registrarSubtipo(
    subtipo: SubtipoProfesional,
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }> {
    const idEspecialidades = input.idEspecialidades ?? [];

    // `medico_especialidad.id_persona` referencia a `medico`, asi que una
    // especialidad en un enfermero o farmaceuta no tendria donde guardarse.
    if (subtipo !== 'medico' && idEspecialidades.length > 0) {
      throw new AppError(
        400,
        'ESPECIALIDADES_NO_APLICAN',
        'Solo los médicos pueden tener especialidades.',
      );
    }

    try {
      return await enTransaccion((repo) =>
        repo.registrarSubtipo(subtipo, {
          idPersona: input.idPersona,
          numeroMatricula: input.numeroMatricula,
          idEspecialidades,
        }),
      );
    } catch (error) {
      throw traducirRegistro(error, subtipo) ?? error;
    }
  }

  return {
    listar(input) {
      return repository.listar(input);
    },

    registrarMedico(input) {
      return registrarSubtipo('medico', input);
    },

    registrarEnfermero(input) {
      return registrarSubtipo('enfermero', input);
    },

    registrarFarmaceuta(input) {
      return registrarSubtipo('farmaceuta', input);
    },

    async asignarEspecialidad({ idPersona, idEspecialidad }) {
      try {
        const estado = await repository.asignarEspecialidad({
          idPersona,
          idEspecialidad,
        });
        return { idPersona, idEspecialidad, estado };
      } catch (error) {
        if (isForeignKeyViolation(error, FK_ESPECIALIDAD)) {
          throw new AppError(
            400,
            'ESPECIALIDAD_INVALIDA',
            'La especialidad indicada no existe.',
          );
        }
        // La FK va contra `medico`: salta si la persona no es medico.
        if (isForeignKeyViolation(error, FK_MEDICO_ESPECIALIDAD)) {
          throw new AppError(
            400,
            'NO_ES_MEDICO',
            'Solo los médicos pueden tener especialidades.',
          );
        }
        throw error;
      }
    },

    listarEspecialidades() {
      return repository.listarEspecialidades();
    },

    async crearEspecialidad(input: CrearEspecialidadBody) {
      const datos: CrearEspecialidadInput = {
        nombre: input.nombre,
        descripcion: input.descripcion ?? null,
      };

      try {
        return await repository.crearEspecialidad(datos);
      } catch (error) {
        if (isUniqueViolation(error, INDICE_ESPECIALIDAD_NOMBRE)) {
          throw new AppError(
            409,
            'ESPECIALIDAD_DUPLICADA',
            'Ya existe una especialidad con ese nombre.',
          );
        }
        throw error;
      }
    },
  };
}
