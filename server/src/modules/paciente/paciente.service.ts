import { AppError } from '../../lib/http-error.js';
import type { ActorHospital } from '../../lib/auth-context.js';
import { isUniqueViolation } from '../../lib/pg-error.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type { UsuarioRepository } from '../usuario/usuario.repository.js';
import type { UsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import type {
  CondicionPaciente,
  PacienteListado,
  PacienteRepository,
} from './paciente.repository.js';
import type {
  ActualizarPacienteBody,
  CrearPacienteBody,
  ListarPacientesQuery,
} from './paciente.schemas.js';

// Unicidad de `persona`: el documento es UNIQUE de columna y el email tiene un
// índice unico sobre `lower(email)` (migracion 0000).
const INDICE_DOCUMENTO = 'persona_numero_documento_key';
const INDICE_EMAIL_LOWER = 'persona_email_lower_idx';

type PacienteTxRepos = {
  paciente: PacienteRepository;
  persona: PersonaRepository;
  usuario: UsuarioRepository;
  rol: RolRepository;
  usuarioRol: UsuarioRolRepository;
};

/**
 * Transacción del módulo: expone repos enlazados al executor de la transacción
 * para que el alta (persona + ficha + rol PACIENTE) sea atómica.
 */
export type PacienteTransactionRunner = <T>(
  fn: (repos: PacienteTxRepos) => Promise<T>,
) => Promise<T>;

export type DisponibilidadPacienteEstado =
  'disponible' | 'persona_sin_cuenta' | 'con_cuenta_sin_rol' | 'ya_paciente';

export type DisponibilidadPaciente = {
  estado: DisponibilidadPacienteEstado;
  persona?: {
    id: string;
    nombre: string;
    apellido: string;
    numeroDocumento: number;
    fechaNacimiento: string | null;
    sexo: 'Masculino' | 'Femenino' | 'Otro';
    telefono: string | null;
    email: string | null;
    domicilio: string | null;
    obraSocial: string | null;
  };
};

export interface PacienteService {
  listar(
    query: ListarPacientesQuery,
  ): Promise<{ filas: PacienteListado[]; total: number }>;
  obtener(idPersona: string): Promise<PacienteListado>;
  /** Ficha del actor autenticado, sin aceptar un id enviado por el cliente. */
  obtenerPropio(actor: ActorHospital): Promise<PacienteListado>;
  disponibilidad(numeroDocumento: number): Promise<DisponibilidadPaciente>;
  condiciones(idPersona: string): Promise<CondicionPaciente[]>;
  crear(input: CrearPacienteBody): Promise<{ idPersona: string }>;
  actualizar(
    idPersona: string,
    input: ActualizarPacienteBody,
  ): Promise<PacienteListado>;
}

export function createPacienteService({
  repository,
  personaRepository,
  usuarioRepository,
  usuarioRolRepository,
  transaction,
}: {
  repository: PacienteRepository;
  personaRepository: PersonaRepository;
  usuarioRepository: UsuarioRepository;
  usuarioRolRepository: UsuarioRolRepository;
  transaction: PacienteTransactionRunner;
}): PacienteService {
  const obtenerPaciente = async (
    idPersona: string,
  ): Promise<PacienteListado> => {
    const fila = await repository.obtenerPorId(idPersona);
    if (!fila) {
      throw new AppError(
        404,
        'PACIENTE_NO_ENCONTRADO',
        'El paciente no existe o está dado de baja.',
      );
    }
    return fila;
  };

  return {
    async listar(query) {
      return repository.listar({
        search: query.search,
        obraSocial: query.obraSocial,
        hospitalId: query.hospitalId,
        orden: query.orden,
        direccion: query.direccion,
        limit: query.porPagina,
        offset: (query.pagina - 1) * query.porPagina,
      });
    },

    async obtener(idPersona) {
      return obtenerPaciente(idPersona);
    },

    async obtenerPropio(actor) {
      if (!actor.idPersona) {
        throw new AppError(
          403,
          'PACIENTE_SIN_FICHA',
          'Tu cuenta no tiene una ficha de paciente asociada.',
        );
      }
      return obtenerPaciente(actor.idPersona);
    },

    async disponibilidad(numeroDocumento) {
      const persona =
        await personaRepository.buscarPorNumeroDocumento(numeroDocumento);
      if (!persona) {
        return { estado: 'disponible' };
      }

      const ficha = await repository.obtenerPorId(persona.id);
      const resumen = {
        id: persona.id,
        nombre: persona.nombre,
        apellido: persona.apellido,
        numeroDocumento: persona.numeroDocumento,
        fechaNacimiento: persona.fechaNacimiento,
        sexo: persona.sexo,
        telefono: persona.telefono,
        email: persona.email,
        domicilio: persona.domicilio,
        obraSocial: ficha?.obraSocial ?? null,
      };

      const usuario = await usuarioRepository.buscarPorPersona(persona.id);
      if (!usuario) {
        return { estado: 'persona_sin_cuenta', persona: resumen };
      }

      const asignaciones = await usuarioRolRepository.listarAsignacionesActivas(
        usuario.id,
      );
      const tieneRolPaciente = asignaciones.some(
        (a) => a.rolNombre === ROLES.PACIENTE,
      );
      if (tieneRolPaciente && ficha) {
        return { estado: 'ya_paciente', persona: resumen };
      }

      return { estado: 'con_cuenta_sin_rol', persona: resumen };
    },

    async condiciones(idPersona) {
      const fila = await repository.obtenerPorId(idPersona);
      if (!fila) {
        throw new AppError(
          404,
          'PACIENTE_NO_ENCONTRADO',
          'El paciente no existe o está dado de baja.',
        );
      }
      return repository.listarCondiciones(idPersona);
    },

    async crear(input) {
      return transaction(async (repos) => {
        try {
          if ('idPersona' in input && input.idPersona) {
            const persona = await repos.persona.obtenerPorId(input.idPersona);
            if (!persona) {
              throw new AppError(
                404,
                'PERSONA_NO_ENCONTRADA',
                'La persona indicada no existe.',
              );
            }

            // Alta DNI-primero sobre una persona existente: asegura ficha y,
            // si tiene cuenta sin rol, agrega PACIENTE en la misma transacción.
            await repos.paciente.asegurarActivo(input.idPersona);
            if (input.obraSocial !== undefined) {
              await repos.paciente.actualizar(input.idPersona, {
                persona: {},
                obraSocial: input.obraSocial,
              });
            }

            const usuario = await repos.usuario.buscarPorPersona(
              input.idPersona,
            );
            if (usuario && !usuario.fechaBaja) {
              const asignaciones =
                await repos.usuarioRol.listarAsignacionesActivas(usuario.id);
              const tieneRolPaciente = asignaciones.some(
                (a) => a.rolNombre === ROLES.PACIENTE,
              );
              if (!tieneRolPaciente) {
                const rolPaciente = await repos.rol.buscarPorNombre(
                  ROLES.PACIENTE,
                );
                if (!rolPaciente) {
                  throw new AppError(
                    500,
                    'REQUIRED_ROLE_MISSING',
                    'No se pudo completar el registro.',
                  );
                }
                await repos.usuarioRol.asignar({
                  idUsuario: usuario.id,
                  idRol: rolPaciente.id,
                  idHospital: null,
                });
              }
            }

            return { idPersona: input.idPersona };
          }

          return await repos.paciente.crearPersonaYPaciente({
            nombre: input.nombre!,
            apellido: input.apellido!,
            numeroDocumento: input.numeroDocumento!,
            fechaNacimiento: input.fechaNacimiento ?? null,
            sexo: input.sexo!,
            telefono: input.telefono ?? null,
            email: input.email ?? null,
            domicilio: input.domicilio ?? null,
            obraSocial: input.obraSocial ?? null,
          });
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

    async actualizar(idPersona, input) {
      const fila = await repository.obtenerPorId(idPersona);
      if (!fila) {
        throw new AppError(
          404,
          'PACIENTE_NO_ENCONTRADO',
          'El paciente no existe o está dado de baja.',
        );
      }

      try {
        const { obraSocial, ...persona } = input;
        const actualizado = await repository.actualizar(idPersona, {
          persona,
          obraSocial,
        });
        if (!actualizado) {
          throw new AppError(
            404,
            'PACIENTE_NO_ENCONTRADO',
            'El paciente no existe o está dado de baja.',
          );
        }
        return actualizado;
      } catch (error) {
        if (isUniqueViolation(error, INDICE_EMAIL_LOWER)) {
          throw new AppError(
            409,
            'EMAIL_DUPLICADO',
            'El email ya está registrado.',
          );
        }
        throw error;
      }
    },
  };
}
