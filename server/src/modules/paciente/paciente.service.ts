import { AppError } from '../../lib/http-error.js';
import { isUniqueViolation } from '../../lib/pg-error.js';
import type {
  PacienteListado,
  PacienteRepository,
} from './paciente.repository.js';
import type {
  CrearPacienteBody,
  ListarPacientesQuery,
} from './paciente.schemas.js';

// Unicidad de `persona`: el documento es UNIQUE de columna y el email tiene un
// índice unico sobre `lower(email)` (migracion 0000).
const INDICE_DOCUMENTO = 'persona_numero_documento_key';
const INDICE_EMAIL_LOWER = 'persona_email_lower_idx';

/**
 * Transacción del módulo: expone el repository de paciente enlazado al
 * executor de la transacción para que el alta (persona + paciente) sea atómica.
 */
export type PacienteTransactionRunner = <T>(
  fn: (repos: { paciente: PacienteRepository }) => Promise<T>,
) => Promise<T>;

export interface PacienteService {
  listar(
    query: ListarPacientesQuery,
  ): Promise<{ filas: PacienteListado[]; total: number }>;
  obtener(idPersona: string): Promise<PacienteListado>;
  crear(input: CrearPacienteBody): Promise<{ idPersona: string }>;
}

export function createPacienteService({
  repository,
  transaction,
}: {
  repository: PacienteRepository;
  transaction: PacienteTransactionRunner;
}): PacienteService {
  return {
    async listar(query) {
      return repository.listar({
        search: query.search,
        obraSocial: query.obraSocial,
        limit: query.porPagina,
        offset: (query.pagina - 1) * query.porPagina,
      });
    },

    async obtener(idPersona) {
      const fila = await repository.obtenerPorId(idPersona);
      if (!fila) {
        throw new AppError(
          404,
          'PACIENTE_NO_ENCONTRADO',
          'El paciente no existe o está dado de baja.',
        );
      }
      return fila;
    },

    async crear(input) {
      return transaction(async ({ paciente }) => {
        try {
          return await paciente.crearPersonaYPaciente(input);
        } catch (error) {
          if (isUniqueViolation(error, INDICE_DOCUMENTO)) {
            throw new AppError(
              409,
              'DOCUMENTO_DUPLICADO',
              'El número de documento ya está registrado.',
            );
          }
          if (isUniqueViolation(error, INDICE_EMAIL_LOWER)) {
            throw new AppError(
              409,
              'EMAIL_DUPLICADO',
              'El email ya está registrado.',
            );
          }
          throw error;
        }
      });
    },
  };
}
