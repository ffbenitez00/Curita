import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import { isForeignKeyViolation } from '../../lib/pg-error.js';
import { ROLES } from '../rol/rol.constants.js';
import type {
  CondicionListada,
  CrearEstudioInput,
  EstadoEstudio,
  EstadoEstudioActual,
  EstudioFila,
  EstudioRepository,
  ListarEstudioInput,
} from './estudio.repository.js';
import { ESTADO_INICIAL_ESTUDIO } from './estudio.repository.js';
import type { CrearEstudioBody } from './estudio.schemas.js';

/**
 * Transiciones permitidas. El enum no tiene `cancelable` (ver
 * `estado_estudio_enum`), asi que la cadena es estricta: un estudio no puede
 * saltear la revision ni volver atras.
 */
const TRANSICIONES: Record<EstadoEstudio, EstadoEstudio[]> = {
  pendiente: ['en_revision'],
  en_revision: ['aceptado'],
  aceptado: [],
};

// Nombres de constraints generados por drizzle en la migracion 0006.
const FK_ESTUDIO_PACIENTE = 'estudio_id_paciente_paciente_id_persona_fk';
const FK_ESTUDIO_HOSPITAL = 'estudio_id_hospital_hospital_id_fk';
const FK_ESTADO_ESTUDIO = 'estado_estudio_id_estudio_estudio_id_fk';
const FK_ESTUDIO_CONDICION = 'estudio_condicion_id_condicion_condicion_id_fk';
const FK_ESTADO_USUARIO = 'estado_estudio_id_usuario_usuario_id_fk';

export type ListarEstudiosResultado = {
  filas: EstudioFila[];
  total: number;
};

export interface EstudioService {
  listar(
    actor: ActorHospital,
    input: ListarEstudioInput,
  ): Promise<ListarEstudiosResultado>;
  crear(actor: ActorHospital, input: CrearEstudioBody): Promise<{ id: string }>;
  registrarEstado(input: {
    idEstudio: string;
    estado: EstadoEstudio;
    idUsuario: string;
  }): Promise<EstadoEstudioActual>;
  obtenerEstadoActual(idEstudio: string): Promise<EstadoEstudioActual>;
  listarCondiciones(): Promise<CondicionListada[]>;
}

export function createEstudioService({
  repository,
}: {
  repository: EstudioRepository;
}): EstudioService {
  return {
    async listar(actor, input) {
      // Un PACIENTE solo ve sus propios estudios: se descarta el `idPaciente`
      // del query en vez de rechazarlo, para no filtrar que el filtro exists.
      const idPaciente = actor.roles.includes(ROLES.PACIENTE)
        ? (actor.idPersona ?? undefined)
        : input.idPaciente;

      if (actor.roles.includes(ROLES.PACIENTE) && !idPaciente) {
        throw new AppError(
          403,
          'PACIENTE_SIN_FICHA',
          'Tu usuario no está asociado a un paciente.',
        );
      }

      return repository.listar({ ...input, idPaciente });
    },

    async crear(actor, input) {
      const datos: CrearEstudioInput = {
        idPaciente: input.idPaciente,
        idHospital: resolverHospital(actor, input.idHospital ?? null),
        descripcion: input.descripcion,
        adjuntoUrl: input.adjuntoUrl ?? null,
        idCondiciones: input.idCondiciones,
      };

      try {
        return await repository.crear(datos);
      } catch (error) {
        if (isForeignKeyViolation(error, FK_ESTUDIO_PACIENTE)) {
          throw new AppError(
            400,
            'PACIENTE_INVALIDO',
            'El paciente indicado no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_ESTUDIO_HOSPITAL)) {
          throw new AppError(
            400,
            'HOSPITAL_INVALIDO',
            'El hospital indicado no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_ESTUDIO_CONDICION)) {
          throw new AppError(
            400,
            'CONDICION_INVALIDA',
            'Alguna de las condiciones indicadas no existe.',
          );
        }
        throw error;
      }
    },

    async registrarEstado({ idEstudio, estado, idUsuario }) {
      const actual = await repository.obtenerEstadoActual(idEstudio);

      if (!actual) {
        throw new AppError(
          404,
          'ESTUDIO_NO_ENCONTRADO',
          'El estudio no existe o no tiene estados.',
        );
      }

      if (!TRANSICIONES[actual.estado].includes(estado)) {
        throw new AppError(
          409,
          'TRANSICION_INVALIDA',
          `No se puede pasar de "${actual.estado}" a "${estado}".`,
        );
      }

      try {
        return await repository.registrarEstado({
          idEstudio,
          idUsuario,
          estado,
        });
      } catch (error) {
        if (isForeignKeyViolation(error, FK_ESTADO_ESTUDIO)) {
          throw new AppError(
            404,
            'ESTUDIO_NO_ENCONTRADO',
            'El estudio no existe.',
          );
        }
        // `id_usuario` sale del actor, asi que solo falla si el usuario se borro
        // entre el login y el insert.
        if (isForeignKeyViolation(error, FK_ESTADO_USUARIO)) {
          throw new AppError(
            401,
            'USUARIO_INVALIDO',
            'Tu usuario ya no está activo.',
          );
        }
        throw error;
      }
    },

    async obtenerEstadoActual(idEstudio) {
      const actual = await repository.obtenerEstadoActual(idEstudio);

      if (!actual) {
        throw new AppError(
          404,
          'ESTUDIO_NO_ENCONTRADO',
          'El estudio no existe o no tiene estados.',
        );
      }

      return actual;
    },

    listarCondiciones() {
      return repository.listarCondiciones();
    },
  };
}

/**
 * Un HOSPITAL_ADMIN solo puede crear estudios en su hospital: se ignora el
 * `idHospital` del body. Un SUPER_ADMIN puede dejarlo null (estudio sin
 * hospital) o elegir cualquiera.
 */
function resolverHospital(
  actor: ActorHospital,
  idHospitalSolicitado: string | null,
): string | null {
  if (!actor.roles.includes(ROLES.HOSPITAL_ADMIN)) {
    return idHospitalSolicitado;
  }

  if (!actor.idHospitalActivo) {
    throw new AppError(
      403,
      'HOSPITAL_SIN_ASIGNAR',
      'Tu usuario no tiene un hospital asignado.',
    );
  }

  return actor.idHospitalActivo;
}

// Reexportado para que quien use el servicio no tenga que conocer el repositorio
// solo para saber con que estado nace un estudio.
export { ESTADO_INICIAL_ESTUDIO };
