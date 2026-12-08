import { AppError } from '../../lib/http-error.js';
import type { TokenService } from '../../lib/jwt.js';
import type { PasswordHasher } from '../../lib/password.js';
import type { HospitalRepository } from '../hospital/hospital.repository.js';
import type { PacienteRepository } from '../paciente/paciente.repository.js';
import type { PermisoRepository } from '../permiso/permiso.repository.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import type {
  MatriculaProfesional,
  ProfesionalRepository,
} from '../profesional/profesional.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { subtipoDeRol } from '../rol/rol.jerarquia.js';
import type { RolRepository } from '../rol/rol.repository.js';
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
  pacienteRepository: PacienteRepository;
  permisoRepository: PermisoRepository;
  hospitalRepository: HospitalRepository;
  profesionalRepository: ProfesionalRepository;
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
  estadoDocumento?: DocumentoEstado;
  estadoEmail?: DocumentoEstado;
  /** Con la cuenta ya registrada: si además tiene el rol global `PACIENTE`. */
  tieneRolPaciente?: boolean;
  /** `false` si la ficha detectada no tiene fecha para verificar. */
  verificable?: boolean;
  prefill?: PrefillOnboarding;
  prefillMascarado?: { nombre: string; apellido: string };
};

/** Estado del DNI para el onboarding por recepción. */
export type DocumentoEstado = 'disponible' | 'registrable' | 'registrado';

/** Datos editables de una ficha sin cuenta, ya verificada por fecha de nacimiento. */
export type PrefillOnboarding = {
  nombre: string;
  apellido: string;
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  domicilio: string | null;
  email: string | null;
};

export type CheckDocumentoResult = {
  estado: DocumentoEstado;
  /** Con la cuenta ya registrada: si además tiene el rol global `PACIENTE`. */
  tieneRolPaciente?: boolean;
  /** Sólo con DNI + fecha de nacimiento coincidentes. */
  prefill?: PrefillOnboarding;
  /** Pista cuando hay ficha pero todavía no se verificó la fecha. */
  prefillMascarado?: { nombre: string; apellido: string };
  /** `false` si la ficha no tiene fecha de nacimiento para verificar. */
  verificable: boolean;
};

export type CheckEmailResult = {
  estado: DocumentoEstado;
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
  /** Permisos de `permiso_rol` para este rol (los directos no cuentan). */
  permisos: string[];
};

export type SessionHospital = {
  id: string;
  nombre: string;
  logoUrl: string | null;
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
    /** Necesario para confirmar el alta de `PACIENTE` sobre la propia cuenta. */
    numeroDocumento: number | null;
    telefono: string | null;
    fechaNacimiento: string | null;
    sexo: 'Masculino' | 'Femenino' | 'Otro';
    domicilio: string | null;
    /** Solo se publica si el usuario tiene el rol `PACIENTE` asignado. */
    obraSocial?: string | null;
    /** Solo matrículas de los subtipos que corresponden a roles asignados. */
    matriculas: MatriculaProfesional[];
  };
  roles: SessionRol[];
  hospitales: SessionHospital[];
};

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,p=4,t=3$txmQCMBa8aCI66u0+bM/+A$TgJh3dURTiTpmV/Memmg17m1DVWKdfXEmHTKIw31JWs';

/** Pista no reversible para el onboarding: `Ana` → `A***`. */
function enmascarar(valor: string): string {
  const limpio = valor.trim();
  if (limpio.length === 0) return '*';
  return `${limpio[0]}${'*'.repeat(Math.max(3, limpio.length - 1))}`;
}

export interface AuthService {
  signUp(input: SignUpInput): Promise<SignUpResult>;
  checkDocumento(
    numeroDocumento: number,
    fechaNacimiento?: string,
  ): Promise<CheckDocumentoResult>;
  checkEmail(
    email: string,
    numeroDocumento?: number,
  ): Promise<CheckEmailResult>;
  signIn(input: SignInInput): Promise<SignInResult>;
  /** Agrega el rol global `PACIENTE` a la cuenta autenticada. */
  agregarPaciente(usuarioId: string, numeroDocumento: number): Promise<void>;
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
  pacienteRepository,
  permisoRepository,
  hospitalRepository,
  profesionalRepository,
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

          let idPersona: string;

          if (existentePorDocumento) {
            // Onboarding: la persona ya existe (normalmente creada por
            // recepción) pero no tiene cuenta. Si ya tiene usuario —activo o
            // dado de baja— no se crea otra: `usuario.id_persona` es unico.
            const usuarioExistente = await usuario.buscarPorPersona(
              existentePorDocumento.id,
            );
            if (usuarioExistente) {
              throw new AppError(
                409,
                'DOCUMENT_ALREADY_REGISTERED',
                'Los datos proporcionados ya se encuentran registrados.',
              );
            }

            // La fecha de nacimiento de la ficha actua como verificación de
            // identidad. Si la ficha no la tiene, se permite completarla.
            if (
              existentePorDocumento.fechaNacimiento !== null &&
              existentePorDocumento.fechaNacimiento !== input.fechaNacimiento
            ) {
              throw new AppError(
                409,
                'DOCUMENTO_NO_VERIFICADO',
                'La fecha de nacimiento no coincide con la ficha registrada.',
                [
                  {
                    field: 'fechaNacimiento',
                    message:
                      'La fecha de nacimiento no coincide con la ficha registrada.',
                  },
                ],
              );
            }

            const emailDeOtraPersona = await persona.buscarPorEmailExcluyendo(
              input.email,
              existentePorDocumento.id,
            );
            if (emailDeOtraPersona) {
              throw new AppError(
                409,
                'EMAIL_ALREADY_REGISTERED',
                'El correo electrónico ya se encuentra registrado.',
              );
            }

            const actualizada = await persona.actualizar(
              existentePorDocumento.id,
              {
                nombre: input.nombre,
                apellido: input.apellido,
                fechaNacimiento: input.fechaNacimiento,
                sexo: input.sexo,
                telefono: input.telefono,
                email: input.email,
                domicilio: input.domicilio,
              },
            );
            idPersona = actualizada.id;
          } else {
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
            idPersona = personaCreada.id;
          }

          const usuarioCreado = await usuario.crear({
            personaId: idPersona,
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

          // La ficha de recepción ya trae su fila en `paciente`; el alta desde
          // cero la crea acá. `asegurarActivo` también reactiva una ficha dada
          // de baja para que ambos caminos converjan.
          await paciente.asegurarActivo(idPersona);

          return {
            id: usuarioCreado.id,
            personaId: idPersona,
            nombre: input.nombre,
            apellido: input.apellido,
            numeroDocumento: input.numeroDocumento,
            email: input.email,
          };
        },
      );
    },

    async checkDocumento(numeroDocumento, fechaNacimiento) {
      const persona =
        await personaRepository.buscarPorNumeroDocumento(numeroDocumento);
      if (!persona) {
        return { estado: 'disponible', verificable: false };
      }

      const usuario = await usuarioRepository.buscarPorPersona(persona.id);
      if (usuario) {
        const asignaciones =
          await usuarioRolRepository.listarAsignacionesActivas(usuario.id);
        return {
          estado: 'registrado',
          tieneRolPaciente: asignaciones.some(
            (a) => a.rolNombre === ROLES.PACIENTE,
          ),
          verificable: false,
        };
      }

      // Ficha de recepción sin cuenta: la fecha de nacimiento verifica la
      // identidad antes de devolver los datos editables completos.
      const verificable = persona.fechaNacimiento !== null;
      if (verificable && fechaNacimiento === persona.fechaNacimiento) {
        return {
          estado: 'registrable',
          verificable,
          prefill: {
            nombre: persona.nombre,
            apellido: persona.apellido,
            fechaNacimiento: persona.fechaNacimiento,
            sexo: persona.sexo,
            telefono: persona.telefono,
            domicilio: persona.domicilio,
            email: persona.email,
          },
        };
      }

      return {
        estado: 'registrable',
        verificable,
        prefillMascarado: {
          nombre: enmascarar(persona.nombre),
          apellido: enmascarar(persona.apellido),
        },
      };
    },

    async checkEmail(email, numeroDocumento) {
      const persona = await personaRepository.buscarPorEmail(email);
      if (!persona) {
        return { estado: 'disponible' };
      }

      const usuario = await usuarioRepository.buscarPorPersona(persona.id);
      if (usuario) {
        return { estado: 'registrado' };
      }

      // Ficha sin cuenta: su email sólo es reutilizable por el mismo DNI que
      // está haciendo el onboarding.
      if (
        numeroDocumento !== undefined &&
        persona.numeroDocumento === numeroDocumento
      ) {
        return { estado: 'registrable' };
      }

      return { estado: 'registrado' };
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

    async agregarPaciente(usuarioId, numeroDocumento) {
      const usuarioActivo =
        await usuarioRepository.buscarActivoPorId(usuarioId);
      if (!usuarioActivo) {
        throw new AppError(
          401,
          'UNAUTHENTICATED',
          'Se requiere iniciar sesión.',
        );
      }

      // El DNI que se confirma tiene que ser el de la propia cuenta: nadie
      // agrega el rol Paciente a otra persona desde el sign-up.
      if (usuarioActivo.numeroDocumento !== numeroDocumento) {
        throw new AppError(
          403,
          'DOCUMENTO_NO_COINCIDE',
          'El documento no coincide con la cuenta iniciada.',
        );
      }

      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      if (asignaciones.some((a) => a.rolNombre === ROLES.PACIENTE)) {
        throw new AppError(
          409,
          'YA_ES_PACIENTE',
          'La cuenta ya tiene el rol Paciente.',
        );
      }

      await transaction(async ({ rol, usuarioRol, paciente }) => {
        const rolPaciente = await rol.buscarPorNombre(ROLES.PACIENTE);
        if (!rolPaciente) {
          throw new AppError(
            500,
            'REQUIRED_ROLE_MISSING',
            'No se pudo completar el registro.',
          );
        }

        // El rol global y su ficha clínica son inseparables.
        await usuarioRol.asignar({
          idUsuario: usuarioId,
          idRol: rolPaciente.id,
          idHospital: null,
        });
        await paciente.asegurarActivo(usuarioActivo.personaId);
      });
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

      const idsRol = [...new Set(asignaciones.map((a) => a.idRol))];
      const permisosPorRol =
        await permisoRepository.listarNombresAgrupadosPorRol(idsRol);

      const roles: SessionRol[] = asignaciones.map((asignacion) => ({
        id: asignacion.idRol,
        nombre: asignacion.rolNombre,
        idHospital: asignacion.idHospital,
        // Solo cuentan los permisos de `permiso_rol` de este rol: los directos
        // (`usuario_permiso`) se ignoran en toda la cadena de autorizacion.
        permisos: permisosPorRol.get(asignacion.idRol) ?? [],
      }));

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
        logoUrl: hospital.logoUrl,
        roles: asignaciones
          .filter((a) => a.idHospital === hospital.id)
          .map((a) => a.rolNombre),
      }));

      // El perfil muestra atributos reales de la BD y los filtra por TODOS los
      // roles asignados (no por la vista activa). Nada de esto viaja en el JWT.
      const [personaFicha, matriculasBD] = await Promise.all([
        personaRepository.obtenerPorId(usuarioActivo.personaId),
        profesionalRepository.listarMatriculas(usuarioActivo.personaId),
      ]);
      const nombresRoles = asignaciones.map((a) => a.rolNombre);
      const subtiposHabilitados = new Set(
        nombresRoles
          .map(subtipoDeRol)
          .filter((subtipo): subtipo is NonNullable<typeof subtipo> =>
            Boolean(subtipo),
          ),
      );
      const matriculas = matriculasBD.filter((matricula) =>
        subtiposHabilitados.has(matricula.subtipo),
      );
      const obraSocial = nombresRoles.includes(ROLES.PACIENTE)
        ? ((await pacienteRepository.obtenerPorId(usuarioActivo.personaId))
            ?.obraSocial ?? null)
        : undefined;

      return {
        usuario: {
          id: usuarioActivo.id,
          personaId: usuarioActivo.personaId,
          mustChangePassword: usuarioActivo.mustChangePassword,
        },
        persona: {
          id: usuarioActivo.personaId,
          nombre: personaFicha?.nombre ?? usuarioActivo.nombre,
          apellido: personaFicha?.apellido ?? usuarioActivo.apellido,
          email: personaFicha?.email ?? usuarioActivo.email,
          numeroDocumento:
            personaFicha?.numeroDocumento ?? usuarioActivo.numeroDocumento,
          telefono: personaFicha?.telefono ?? null,
          fechaNacimiento: personaFicha?.fechaNacimiento ?? null,
          sexo: personaFicha?.sexo ?? usuarioActivo.sexo,
          domicilio: personaFicha?.domicilio ?? null,
          ...(obraSocial === undefined ? {} : { obraSocial }),
          matriculas,
        },
        roles,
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

      // La obra social es un dato de la ficha de PACIENTE, no de la persona.
      // El server decide por roles asignados en BD: el cliente no manda roles.
      // Se valida antes de escribir para no dejar cambios parciales.
      if (input.obraSocial !== undefined) {
        const asignaciones =
          await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
        if (!asignaciones.some((a) => a.rolNombre === ROLES.PACIENTE)) {
          throw new AppError(
            403,
            'PERMISO_INSUFICIENTE',
            'La obra social solo se puede editar con el rol PACIENTE.',
          );
        }
      }

      if (Object.keys(datosPersona).length > 0) {
        await personaRepository.actualizar(
          usuarioActivo.personaId,
          datosPersona,
        );
      }

      if (input.obraSocial !== undefined) {
        const obraSocial = input.obraSocial?.trim() || null;
        await pacienteRepository.asegurarActivo(usuarioActivo.personaId);
        await pacienteRepository.actualizar(usuarioActivo.personaId, {
          persona: {},
          obraSocial,
        });
      }
    },
  };
}
