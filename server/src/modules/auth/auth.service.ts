import { AppError } from '../../lib/http-error.js';
import type { TokenService } from '../../lib/jwt.js';
import type { PasswordHasher } from '../../lib/password.js';
import type { HospitalRepository } from '../hospital/hospital.repository.js';
import type { PacienteRepository } from '../paciente/paciente.repository.js';
import type { PermisoRepository } from '../permiso/permiso.repository.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type { UsuarioPermisoRepository } from '../usuario/usuarioPermiso.repository.js';
import type { UsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../usuario/usuario.repository.js';
import type {
  SignInInput,
  SignUpInput,
  CambiarPasswordInput,
  ActualizarPerfilInput,
} from './auth.schemas.js';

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
  usuarioRepository: UsuarioRepository;
  usuarioRolRepository: UsuarioRolRepository;
  usuarioPermisoRepository: UsuarioPermisoRepository;
  permisoRepository: PermisoRepository;
  hospitalRepository: HospitalRepository;
  tokenService: TokenService;
  expiresInSeconds: number;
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

export type SignInResult = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};

export type SessionRol = {
  id: string;
  nombre: string;
  idHospital: string | null;
};

export type SessionHospital = {
  id: string;
  nombre: string;
  roles: string[];
};

export type Session = {
  usuario: {
    id: string;
    personaId: string;
    mustChangePassword: boolean;
  };
  persona: {
    id: string;
    nombre: string;
    apellido: string;
    email: string | null;
  };
  roles: SessionRol[];
  permisos: string[];
  hospitales: SessionHospital[];
};

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,p=4,t=3$txmQCMBa8aCI66u0+bM/+A$TgJh3dURTiTpmV/Memmg17m1DVWKdfXEmHTKIw31JWs';

export interface AuthService {
  signUp(input: SignUpInput): Promise<SignUpResult>;
  checkDocumento(numeroDocumento: number): Promise<{ disponible: boolean }>;
  checkEmail(email: string): Promise<{ disponible: boolean }>;
  signIn(input: SignInInput): Promise<SignInResult>;
  getSession(usuarioId: string): Promise<Session>;
  cambiarPassword(
    usuarioId: string,
    input: CambiarPasswordInput,
  ): Promise<void>;
  actualizarPerfil(
    usuarioId: string,
    input: ActualizarPerfilInput,
  ): Promise<void>;
}

export function createAuthService({
  transaction,
  hasher,
  personaRepository,
  usuarioRepository,
  usuarioRolRepository,
  usuarioPermisoRepository,
  permisoRepository,
  hospitalRepository,
  tokenService,
  expiresInSeconds,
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

    async signIn(input) {
      const usuarioEncontrado =
        await usuarioRepository.buscarPorEmailConCredenciales(input.email);

      // Siempre se verifica un hash (real o dummy) para no filtrar por timing.
      const passwordHash =
        usuarioEncontrado?.passwordHash ?? DUMMY_PASSWORD_HASH;
      const passwordValida = await hasher.verify(input.password, passwordHash);

      const puedeIngresar =
        usuarioEncontrado !== undefined &&
        usuarioEncontrado.fechaBaja === null &&
        passwordValida;

      if (!puedeIngresar) {
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'El correo o la contraseña no son correctos.',
        );
      }

      const accessToken = await tokenService.sign({
        sub: usuarioEncontrado.id,
      });

      return { accessToken, tokenType: 'Bearer', expiresIn: expiresInSeconds };
    },

    async getSession(usuarioId) {
      const usuarioActivo =
        await usuarioRepository.buscarActivoPorId(usuarioId);
      if (!usuarioActivo) {
        throw new AppError(
          401,
          'UNAUTHENTICATED',
          'Se requiere iniciar sesión.',
        );
      }

      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);

      const roles: SessionRol[] = asignaciones.map((asignacion) => ({
        id: asignacion.idRol,
        nombre: asignacion.rolNombre,
        idHospital: asignacion.idHospital,
      }));

      const idsRol = [...new Set(asignaciones.map((a) => a.idRol))];
      const [permisosDeRoles, permisosDirectos] = await Promise.all([
        permisoRepository.listarNombresPorRoles(idsRol),
        usuarioPermisoRepository.listarPermisosDirectosActivos(usuarioId),
      ]);
      const permisos = [...new Set([...permisosDeRoles, ...permisosDirectos])];

      const idsHospital = [
        ...new Set(
          asignaciones
            .map((a) => a.idHospital)
            .filter((id): id is string => id !== null),
        ),
      ];
      const hospitalesBase = await hospitalRepository.listarPorIds(idsHospital);
      const hospitales: SessionHospital[] = hospitalesBase.map((hospital) => ({
        id: hospital.id,
        nombre: hospital.nombre,
        roles: asignaciones
          .filter((a) => a.idHospital === hospital.id)
          .map((a) => a.rolNombre),
      }));

      return {
        usuario: {
          id: usuarioActivo.id,
          personaId: usuarioActivo.personaId,
          mustChangePassword: usuarioActivo.mustChangePassword,
        },
        persona: {
          id: usuarioActivo.personaId,
          nombre: usuarioActivo.nombre,
          apellido: usuarioActivo.apellido,
          email: usuarioActivo.email,
        },
        roles,
        permisos,
        hospitales,
      };
    },

    async cambiarPassword(usuarioId, input) {
      const usuarioActivo =
        await usuarioRepository.buscarActivoPorId(usuarioId);
      if (!usuarioActivo) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe.',
        );
      }

      // Obtener el hash de contraseña
      const passwordHash =
        await usuarioRepository.buscarPasswordHashPorId(usuarioId);
      if (!passwordHash) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe.',
        );
      }

      // Verificar contraseña actual
      const passwordValida = await hasher.verify(
        input.passwordActual,
        passwordHash,
      );
      if (!passwordValida) {
        throw new AppError(
          401,
          'PASSWORD_INCORRECTA',
          'La contraseña actual no es correcta.',
        );
      }

      // Hashear nueva contraseña
      const nuevoHash = await hasher.hash(input.passwordNuevo);

      // Actualizar hash y poner must_change_password = false
      await usuarioRepository.actualizarPasswordHash(usuarioId, nuevoHash);
    },

    async actualizarPerfil(usuarioId, input) {
      const usuarioActivo =
        await usuarioRepository.buscarActivoPorId(usuarioId);
      if (!usuarioActivo) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe.',
        );
      }

      // Verificar contraseña actual
      const passwordHash =
        await usuarioRepository.buscarPasswordHashPorId(usuarioId);
      if (!passwordHash) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe.',
        );
      }

      const passwordValida = await hasher.verify(
        input.passwordActual,
        passwordHash,
      );
      if (!passwordValida) {
        throw new AppError(
          401,
          'PASSWORD_INCORRECTA',
          'La contraseña actual no es correcta.',
        );
      }

      // Preparar datos para actualizar
      const datosPersona: { email?: string; telefono?: string } = {};

      if (input.email && input.email.trim()) {
        const email = input.email.trim().toLowerCase();
        const existente = await personaRepository.buscarPorEmailExcluyendo(
          email,
          usuarioActivo.personaId,
        );
        if (existente) {
          throw new AppError(
            409,
            'EMAIL_DUPLICADO',
            'El email ya está en uso por otra persona.',
          );
        }
        datosPersona.email = email;
      }

      if (input.telefono && input.telefono.trim()) {
        datosPersona.telefono = input.telefono.trim();
      }

      if (Object.keys(datosPersona).length > 0) {
        await personaRepository.actualizar(
          usuarioActivo.personaId,
          datosPersona,
        );
      }
    },
  };
}
