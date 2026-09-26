import { AppError } from '../../lib/http-error.js';
import type { PasswordHasher } from '../../lib/password.js';
import type { PacienteRepository } from '../paciente/paciente.repository.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type { UsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../usuario/usuario.repository.js';
import type { SignUpInput } from './auth.schemas.js';

export type RepositoryContext = {
  persona: PersonaRepository;
  usuario: UsuarioRepository;
  rol: RolRepository;
  usuarioRol: UsuarioRolRepository;
  paciente: PacienteRepository;
};

export type TransactionRunner = <T>(
  fn: (repos: RepositoryContext) => Promise<T>,
) => Promise<T>;

export type AuthDependencies = {
  transaction: TransactionRunner;
  hasher: PasswordHasher;
  personaRepository: PersonaRepository;
};

export type SignUpResult = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  email: string;
};

export type AvailabilityResponse = {
  numeroDocumentoDisponible?: boolean;
  emailDisponible?: boolean;
};

export interface AuthService {
  signUp(input: SignUpInput): Promise<SignUpResult>;
  checkDocumento(numeroDocumento: number): Promise<{ disponible: boolean }>;
  checkEmail(email: string): Promise<{ disponible: boolean }>;
}

export function createAuthService({
  transaction,
  hasher,
  personaRepository,
}: AuthDependencies): AuthService {
  return {
    async signUp(input) {
      const passwordHash = await hasher.hash(input.password);

      return transaction(
        async ({ persona, usuario, rol, usuarioRol, paciente }) => {
          const existentePorDocumento = await persona.buscarPorNumeroDocumento(
            input.numeroDocumento,
          );
          if (existentePorDocumento) {
            throw new AppError(
              409,
              'DOCUMENT_ALREADY_REGISTERED',
              'Los datos proporcionados ya se encuentran registrados.',
            );
          }

          const existentePorEmail = await persona.buscarPorEmail(input.email);
          if (existentePorEmail) {
            throw new AppError(
              409,
              'EMAIL_ALREADY_REGISTERED',
              'El correo electrónico ya se encuentra registrado.',
            );
          }

          const personaCreada = await persona.crear({
            nombre: input.nombre,
            apellido: input.apellido,
            numeroDocumento: input.numeroDocumento,
            fechaNacimiento: input.fechaNacimiento,
            sexo: input.sexo,
            telefono: input.telefono,
            email: input.email,
            domicilio: input.domicilio,
          });

          const usuarioCreado = await usuario.crear({
            personaId: personaCreada.id,
            passwordHash,
          });

          const rolPaciente = await rol.buscarPorNombre(ROLES.PACIENTE);
          if (!rolPaciente) {
            throw new AppError(
              500,
              'REQUIRED_ROLE_MISSING',
              'No se pudo completar el registro.',
            );
          }

          await usuarioRol.asignar({
            idUsuario: usuarioCreado.id,
            idRol: rolPaciente.id,
            idHospital: null,
          });

          await paciente.crear({ personaId: personaCreada.id });

          return {
            id: usuarioCreado.id,
            personaId: personaCreada.id,
            nombre: input.nombre,
            apellido: input.apellido,
            numeroDocumento: input.numeroDocumento,
            email: input.email,
          };
        },
      );
    },

    async checkDocumento(numeroDocumento) {
      const existente =
        await personaRepository.buscarPorNumeroDocumento(numeroDocumento);
      return { disponible: !existente };
    },

    async checkEmail(email) {
      const existente = await personaRepository.buscarPorEmail(email);
      return { disponible: !existente };
    },
  };
}
