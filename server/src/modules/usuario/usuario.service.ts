import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import {
  estadoTurno,
  medico,
  persona as personaTable,
  turno,
  usuario as usuarioTable,
} from '../../db/schema/index.js';

import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import type { PasswordHasher } from '../../lib/password.js';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type { HospitalRepository } from '../hospital/hospital.repository.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import type { ProfesionalRepository } from '../profesional/profesional.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import {
  esRolProfesional,
  nivelActor,
  nivelRol,
  puedeOtorgarRol,
  subtipoDeRol,
  type SubtipoProfesional,
} from '../rol/rol.jerarquia.js';
import {
  esSuperAdminGlobal,
  resolverAlcanceAsignacion,
} from '../rol/rol.asignacion.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type {
  ActualizarPersonaInput,
  PersonaCreada,
} from '../persona/persona.repository.js';
import type {
  AsignacionUsuario,
  UsuarioRolRepository,
} from './usuarioRol.repository.js';
import type {
  UsuarioCuenta,
  UsuarioListado,
  UsuarioRepository,
} from './usuario.repository.js';
import type { ListarUsuariosQuery, RolAsignable } from './usuario.schemas.js';
import { ROLES_ASIGNABLES } from './usuario.schemas.js';
import type { TransactionRunner } from './usuario.dependencies.js';

const FK_PERSONA_USUARIO = 'usuario_id_persona_persona_id_fk';
const INDICE_EMAIL_LOWER = 'persona_email_lower_idx';
const INDICE_DOCUMENTO = 'persona_numero_documento_key';
const INDICE_USUARIO_ROL = 'usuario_rol_asignacion_activa_idx';

// Indices de los subtipos profesionales: mismo criterio que
// `profesional.service`, para traducir la violacion al crear el subtipo
// dentro del alta de usuario.
const INDICE_MATRICULA: Record<SubtipoProfesional, string> = {
  medico: 'medico_numero_matricula_activo_idx',
  enfermero: 'enfermero_numero_matricula_activo_idx',
  farmaceuta: 'farmaceuta_numero_matricula_activo_idx',
};
const INDICE_SUBTIPO: Record<SubtipoProfesional, string> = {
  medico: 'medico_pkey',
  enfermero: 'enfermero_pkey',
  farmaceuta: 'farmaceuta_pkey',
};

export type ListarUsuariosResultado = {
  items: UsuarioListado[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
};

export type AsignacionDetalle = AsignacionUsuario & {
  estado: 'activa' | 'revocada';
};

export type UsuarioDetalle = UsuarioCuenta & {
  roles: string[];
  asignaciones: AsignacionDetalle[];
  hospitales: { id: string; nombre: string }[];
};

export type CrearUsuarioPersonaInput = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  email: string;
  domicilio: string | null;
};

export type RolAsignacionInput = {
  rol: RolAsignable;
  idHospital?: string | null;
  /** Obligatoria para roles profesionales. */
  numeroMatricula?: string;
  /** Solo aplica a médicos. */
  idEspecialidades?: string[];
};

export type RolInicialInput = RolAsignacionInput;

export type DisponibilidadUsuarioEstado =
  'disponible' | 'persona_sin_usuario' | 'usuario_activo' | 'usuario_inactivo';

export type DisponibilidadUsuario = {
  estado: DisponibilidadUsuarioEstado;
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
  };
  idUsuario?: string;
};

export interface UsuarioService {
  listar(
    actor: ActorHospital,
    query: ListarUsuariosQuery,
  ): Promise<ListarUsuariosResultado>;
  obtener(
    actor: ActorHospital,
    id: string,
  ): Promise<UsuarioDetalle | undefined>;
  crear(
    actor: ActorHospital,
    input: {
      persona: CrearUsuarioPersonaInput;
      password: string;
      rolInicial?: RolInicialInput;
      roles?: RolAsignacionInput[];
      reutilizarPersona?: boolean;
    },
  ): Promise<{ id: string; personaId: string }>;
  disponibilidad(
    actor: ActorHospital,
    numeroDocumento: number,
  ): Promise<DisponibilidadUsuario>;
  actualizar(
    actor: ActorHospital,
    id: string,
    input: { persona: ActualizarPersonaInput },
  ): Promise<void>;
  agregarRol(
    actor: ActorHospital,
    idUsuario: string,
    input: { rol: RolAsignable; idHospital?: string | null },
  ): Promise<void>;
  quitarRol(
    actor: ActorHospital,
    idUsuario: string,
    idAsignacion: string,
  ): Promise<void>;
  darDeBaja(actor: ActorHospital, id: string): Promise<void>;
  reactivar(actor: ActorHospital, id: string): Promise<void>;
  resetearPassword(
    actor: ActorHospital,
    id: string,
    input: { password: string },
  ): Promise<void>;
}

export function createUsuarioService({
  transaction,
  repository,
  usuarioRolRepository,
  personaRepository,
  rolRepository,
  hospitalRepository,
  hasher,
}: {
  transaction: TransactionRunner;
  repository: UsuarioRepository;
  usuarioRolRepository: UsuarioRolRepository;
  personaRepository: PersonaRepository;
  rolRepository: RolRepository;
  hospitalRepository: HospitalRepository;
  hasher: PasswordHasher;
}): UsuarioService {
  function validarRolAsignable(rol: string): asserts rol is RolAsignable {
    if (!(ROLES_ASIGNABLES as readonly string[]).includes(rol)) {
      throw new AppError(
        422,
        'ROL_NO_ASIGNABLE',
        `El rol "${rol}" no puede asignarse desde la administración de usuarios.`,
      );
    }
  }

  /** Nivel del actor según todos sus roles activos (globales + del hospital). */
  function nivelDelActor(actor: ActorHospital): number {
    return nivelActor([...actor.rolesGlobal, ...actor.roles]);
  }

  function validarPuedeOtorgar(actor: ActorHospital, rol: string): void {
    if (!puedeOtorgarRol(nivelDelActor(actor), rol)) {
      throw new AppError(
        403,
        'ROL_JERARQUIA_INSUFICIENTE',
        `No podés otorgar el rol ${rol}: tu jerarquía es menor.`,
      );
    }
  }

  /**
   * Un HOSPITAL_ADMIN solo opera sobre cuentas que tengan al menos una
   * asignación activa en su hospital activo. El alcance no se toma del query:
   * se valida contra las asignaciones reales de la cuenta.
   */
  async function validarAlcanceSobreUsuario(
    actor: ActorHospital,
    idUsuario: string,
  ): Promise<void> {
    if (esSuperAdminGlobal(actor)) {
      return;
    }
    if (!actor.idHospitalActivo) {
      throw new AppError(
        403,
        'HOSPITAL_SIN_ASIGNAR',
        'No tenés un hospital asignado.',
      );
    }
    const asignaciones =
      await usuarioRolRepository.listarAsignacionesActivas(idUsuario);
    if (!asignaciones.some((a) => a.idHospital === actor.idHospitalActivo)) {
      throw new AppError(
        403,
        'USUARIO_FUERA_DE_ALCANCE',
        'El usuario no pertenece a tu hospital.',
      );
    }
  }

  async function resolverRol(rol: string) {
    validarRolAsignable(rol);
    const rolRow = await rolRepository.buscarPorNombre(rol);
    if (!rolRow) {
      throw new AppError(400, 'ROL_INVALIDO', `El rol "${rol}" no existe.`);
    }
    return rolRow;
  }

  type AsignacionResuelta = {
    rolNombre: RolAsignable;
    idRol: string;
    idHospital: string | null;
    numeroMatricula?: string;
    idEspecialidades: string[];
  };

  /**
   * Valida jerarquía, matrícula y ámbito de una asignación antes de escribir.
   * Es el único camino para otorgar roles desde la administración.
   */
  async function resolverAsignacion(
    actor: ActorHospital,
    solicitado: RolAsignacionInput,
  ): Promise<AsignacionResuelta> {
    validarRolAsignable(solicitado.rol);
    validarPuedeOtorgar(actor, solicitado.rol);

    if (
      esRolProfesional(solicitado.rol) &&
      !solicitado.numeroMatricula?.trim()
    ) {
      throw new AppError(
        422,
        'MATRICULA_REQUERIDA',
        `El rol ${solicitado.rol} requiere un número de matrícula.`,
      );
    }

    if (
      solicitado.rol !== ROLES.MEDICO &&
      (solicitado.idEspecialidades?.length ?? 0) > 0
    ) {
      throw new AppError(
        400,
        'ESPECIALIDADES_NO_APLICAN',
        'Solo los médicos pueden tener especialidades.',
      );
    }

    const rolRow = await resolverRol(solicitado.rol);
    const idHospital = await resolverAlcanceAsignacion({
      actor,
      rol: solicitado.rol,
      idHospitalSolicitado: solicitado.idHospital,
      hospitalRepository,
    });

    return {
      rolNombre: solicitado.rol,
      idRol: rolRow.id,
      idHospital,
      numeroMatricula: solicitado.numeroMatricula?.trim(),
      idEspecialidades: solicitado.idEspecialidades ?? [],
    };
  }

  /** Alta del subtipo profesional en la transacción del alta de usuario. */
  async function registrarSubtipoSiCorresponde(
    repos: { profesional: Pick<ProfesionalRepository, 'registrarSubtipo'> },
    asignacion: AsignacionResuelta,
    idPersona: string,
  ): Promise<void> {
    const subtipo = subtipoDeRol(asignacion.rolNombre);
    if (!subtipo) {
      return;
    }
    try {
      await repos.profesional.registrarSubtipo(subtipo, {
        idPersona,
        numeroMatricula: asignacion.numeroMatricula!,
        idEspecialidades: asignacion.idEspecialidades,
      });
    } catch (error) {
      if (isUniqueViolation(error, INDICE_MATRICULA[subtipo])) {
        throw new AppError(
          409,
          'MATRICULA_DUPLICADA',
          'El número de matrícula ya está registrado.',
        );
      }
      if (isUniqueViolation(error, INDICE_SUBTIPO[subtipo])) {
        throw new AppError(
          409,
          'SUBTIPO_YA_REGISTRADO',
          'La persona ya está registrada en ese subtipo profesional.',
        );
      }
      throw error;
    }
  }

  return {
    async listar(actor, query) {
      if (
        query.hospitalId &&
        !esSuperAdminGlobal(actor) &&
        query.hospitalId !== actor.idHospitalActivo
      ) {
        throw new AppError(
          403,
          'HOSPITAL_NO_PERMITIDO',
          'No tenés autorización para operar en ese hospital.',
        );
      }

      const idHospital = esSuperAdminGlobal(actor)
        ? (query.hospitalId ?? null)
        : actor.idHospitalActivo;

      if (!esSuperAdminGlobal(actor) && !idHospital) {
        throw new AppError(
          403,
          'HOSPITAL_SIN_ASIGNAR',
          'No tenés un hospital asignado.',
        );
      }

      const resultado = await repository.listar({
        idHospital,
        q: query.q,
        rol: query.rol,
        estado: query.estado,
        orden: query.orden,
        direccion: query.direccion,
        // El recorte de roles/hospitales de la respuesta aplica solo a actores
        // no globales; el orden debe usar el mismo alcance.
        idHospitalAlcance: esSuperAdminGlobal(actor)
          ? null
          : actor.idHospitalActivo,
        pagina: query.pagina,
        porPagina: query.porPagina,
      });

      // El listado ya está acotado a usuarios con asignación activa en el
      // hospital del actor. Las columnas de roles/hospitales también deben
      // mostrar solo ese hospital: las asignaciones de otros nos son ajenas.
      if (!esSuperAdminGlobal(actor) && actor.idHospitalActivo) {
        const idHospitalActivo = actor.idHospitalActivo;
        return {
          ...resultado,
          items: resultado.items.map((item) => {
            const asignaciones = item.asignaciones.filter(
              (a) => a.idHospital === idHospitalActivo,
            );
            return {
              ...item,
              asignaciones,
              roles: [...new Set(asignaciones.map((a) => a.rolNombre))],
              hospitales: item.hospitales.filter(
                (h) => h.id === idHospitalActivo,
              ),
            };
          }),
        };
      }

      return resultado;
    },

    async obtener(actor, id) {
      const usuario = await repository.buscarPorId(id);
      if (!usuario) {
        return undefined;
      }

      await validarAlcanceSobreUsuario(actor, id);

      const todas = await usuarioRolRepository.listarTodasPorUsuario(id);
      const visibles = esSuperAdminGlobal(actor)
        ? todas
        : todas.filter((a) => a.idHospital === actor.idHospitalActivo);

      const asignaciones: AsignacionDetalle[] = visibles.map((a) => ({
        ...a,
        estado: a.fechaBaja ? 'revocada' : 'activa',
      }));
      const activas = asignaciones.filter((a) => a.estado === 'activa');
      const roles = [...new Set(activas.map((a) => a.rolNombre))];
      const hospitales = [
        ...new Map(
          activas
            .filter(
              (
                a,
              ): a is AsignacionDetalle & {
                idHospital: string;
                hospitalNombre: string;
              } => Boolean(a.idHospital && a.hospitalNombre),
            )
            .map((a) => [a.idHospital, a.hospitalNombre]),
        ),
      ].map(([idHospital, nombre]) => ({ id: idHospital, nombre }));

      return {
        ...usuario,
        roles,
        asignaciones,
        hospitales,
      };
    },

    async disponibilidad(actor, numeroDocumento) {
      const persona =
        await personaRepository.buscarPorNumeroDocumento(numeroDocumento);
      if (!persona) {
        return { estado: 'disponible' };
      }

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
      };

      const usuario = await repository.buscarPorPersona(persona.id);
      if (!usuario) {
        return { estado: 'persona_sin_usuario', persona: resumen };
      }
      if (usuario.fechaBaja) {
        return {
          estado: 'usuario_inactivo',
          persona: resumen,
          idUsuario: usuario.id,
        };
      }

      // Un HOSPITAL_ADMIN no debe ver los datos de una cuenta de otro
      // hospital: alcanza con saber que el DNI ya tiene usuario activo.
      if (!esSuperAdminGlobal(actor)) {
        if (!actor.idHospitalActivo) {
          throw new AppError(
            403,
            'HOSPITAL_SIN_ASIGNAR',
            'No tenés un hospital asignado.',
          );
        }
        const asignaciones =
          await usuarioRolRepository.listarAsignacionesActivas(usuario.id);
        if (
          !asignaciones.some((a) => a.idHospital === actor.idHospitalActivo)
        ) {
          return { estado: 'usuario_activo', idUsuario: usuario.id };
        }
      }

      return {
        estado: 'usuario_activo',
        persona: resumen,
        idUsuario: usuario.id,
      };
    },

    async crear(actor, input) {
      const { persona, password } = input;

      const solicitados: RolAsignacionInput[] = input.roles?.length
        ? input.roles
        : input.rolInicial
          ? [input.rolInicial]
          : [];

      if (solicitados.length === 0 && !esSuperAdminGlobal(actor)) {
        throw new AppError(
          422,
          'ROL_INICIAL_REQUERIDO',
          'Tenés que asignar un rol inicial para crear la cuenta.',
        );
      }

      const asignaciones: AsignacionResuelta[] = [];
      const claves = new Set<string>();
      for (const solicitado of solicitados) {
        const resuelta = await resolverAsignacion(actor, solicitado);
        const clave = `${resuelta.rolNombre}:${resuelta.idHospital ?? 'global'}`;
        if (claves.has(clave)) {
          throw new AppError(
            422,
            'ROL_DUPLICADO_EN_ALTA',
            'El alta incluye el mismo rol y ámbito más de una vez.',
          );
        }
        claves.add(clave);
        asignaciones.push(resuelta);
      }

      const numeroDocumento = Number(persona.numeroDocumento);
      const personaExistente =
        await personaRepository.buscarPorNumeroDocumento(numeroDocumento);
      const usuarioExistente = personaExistente
        ? await repository.buscarPorPersona(personaExistente.id)
        : undefined;

      if (usuarioExistente?.fechaBaja === null) {
        throw new AppError(
          409,
          'DOCUMENTO_DUPLICADO',
          'El número de documento ya está registrado. Si el usuario ya existe, agregale el rol desde su ficha.',
        );
      }

      if (usuarioExistente) {
        throw new AppError(
          409,
          'USUARIO_INACTIVO_DETECTADO',
          `El documento pertenece a ${usuarioExistente.nombre} ${usuarioExistente.apellido}, un usuario dado de baja. Reactivalo desde la ficha o la lista de usuarios inactivos.`,
          [
            {
              field: 'numeroDocumento',
              message: `El documento pertenece a ${usuarioExistente.nombre} ${usuarioExistente.apellido}, un usuario dado de baja.`,
            },
            { field: 'idUsuario', message: usuarioExistente.id },
          ],
        );
      }

      if (personaExistente && !input.reutilizarPersona) {
        throw new AppError(
          409,
          'PERSONA_SIN_USUARIO',
          'Ya existe una persona con ese documento sin usuario. Confirmá la vinculación para crearle la cuenta.',
          [
            {
              field: 'numeroDocumento',
              message:
                'Ya existe una persona con ese documento sin usuario. Confirmá la vinculación para crearle la cuenta.',
            },
            { field: 'idPersona', message: personaExistente.id },
          ],
        );
      }

      return transaction(async (tx) => {
        let idPersona: string;

        if (personaExistente) {
          try {
            const actualizada = await tx.persona.actualizar(
              personaExistente.id,
              {
                nombre: persona.nombre,
                apellido: persona.apellido,
                fechaNacimiento: persona.fechaNacimiento,
                sexo: persona.sexo,
                telefono: persona.telefono,
                email: persona.email,
                domicilio: persona.domicilio,
              },
            );
            idPersona = actualizada.id;
          } catch (error) {
            if (isUniqueViolation(error, INDICE_EMAIL_LOWER)) {
              throw new AppError(
                409,
                'EMAIL_DUPLICADO',
                'El email ya está registrado. Si el usuario ya existe, agregale el rol desde su ficha.',
              );
            }
            throw error;
          }
        } else {
          let personaCreada: PersonaCreada;
          try {
            personaCreada = await tx.persona.crear({
              nombre: persona.nombre,
              apellido: persona.apellido,
              numeroDocumento,
              fechaNacimiento:
                persona.fechaNacimiento ??
                new Date().toISOString().split('T')[0],
              sexo: persona.sexo,
              telefono: persona.telefono ?? '',
              email: persona.email,
              domicilio: persona.domicilio ?? '',
            });
          } catch (error) {
            if (isUniqueViolation(error, INDICE_EMAIL_LOWER)) {
              throw new AppError(
                409,
                'EMAIL_DUPLICADO',
                'El email ya está registrado. Si el usuario ya existe, agregale el rol desde su ficha.',
              );
            }
            if (isUniqueViolation(error, INDICE_DOCUMENTO)) {
              throw new AppError(
                409,
                'DOCUMENTO_DUPLICADO',
                'El número de documento ya está registrado. Si el usuario ya existe, agregale el rol desde su ficha.',
              );
            }
            throw error;
          }
          idPersona = personaCreada.id;
        }

        let usuarioCreado: { id: string; personaId: string };
        try {
          usuarioCreado = await tx.usuario.crear({
            personaId: idPersona,
            passwordHash: await hasher.hash(password),
          });
        } catch (error) {
          if (isForeignKeyViolation(error, FK_PERSONA_USUARIO)) {
            throw new AppError(
              400,
              'PERSONA_INVALIDA',
              'La persona indicada no existe.',
            );
          }
          throw error;
        }

        for (const asignacion of asignaciones) {
          try {
            await tx.usuarioRol.asignar({
              idUsuario: usuarioCreado.id,
              idRol: asignacion.idRol,
              idHospital: asignacion.idHospital,
              idAsignadoPor: actor.usuarioId,
            });
          } catch (error) {
            if (isUniqueViolation(error, INDICE_USUARIO_ROL)) {
              throw new AppError(
                409,
                'ROL_YA_ASIGNADO',
                'El usuario ya tiene ese rol en este ámbito.',
              );
            }
            throw error;
          }

          // El rol PACIENTE siempre va acompañado de su ficha clínica. La
          // asignación y la ficha se crean en la misma transacción.
          if (asignacion.rolNombre === ROLES.PACIENTE) {
            await tx.paciente.asegurarActivo(idPersona);
          }

          await registrarSubtipoSiCorresponde(tx, asignacion, idPersona);
        }

        return { id: usuarioCreado.id, personaId: idPersona };
      });
    },

    async actualizar(actor, id, input) {
      await validarAlcanceSobreUsuario(actor, id);

      const usuario = await repository.buscarActivoPorId(id);
      if (!usuario) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe o está dado de baja.',
        );
      }

      if (input.persona.email) {
        const existe = await personaRepository.buscarPorEmailExcluyendo(
          input.persona.email,
          usuario.personaId,
        );
        if (existe) {
          throw new AppError(
            409,
            'EMAIL_DUPLICADO',
            'El email ya está en uso por otro usuario.',
          );
        }
      }

      await personaRepository.actualizar(usuario.personaId, input.persona);
    },

    async agregarRol(actor, idUsuario, input) {
      const usuario = await repository.buscarActivoPorId(idUsuario);
      if (!usuario) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe o está dado de baja.',
        );
      }

      await validarAlcanceSobreUsuario(actor, idUsuario);

      const asignacion = await resolverAsignacion(actor, input);

      const crearAsignacion = async (
        repo: Pick<UsuarioRolRepository, 'crearAsignacion'>,
      ) => {
        await repo.crearAsignacion({
          idUsuario,
          idRol: asignacion.idRol,
          idHospital: asignacion.idHospital,
          idAsignadoPor: actor.usuarioId,
        });
      };

      try {
        if (asignacion.rolNombre === ROLES.PACIENTE) {
          // Igual que en el alta: el rol global y la ficha de paciente son
          // inseparables y se escriben en la misma transacción.
          await transaction(async (repos) => {
            await repos.paciente.asegurarActivo(usuario.personaId);
            await crearAsignacion(repos.usuarioRol);
          });
          return;
        }

        const subtipo = subtipoDeRol(asignacion.rolNombre);
        if (subtipo) {
          // Un rol profesional sin su subtipo no sirve para el directorio ni
          // para las guardias: el alta del rol y la matrícula son atómicas.
          await transaction(async (repos) => {
            const yaTiene = await repos.profesional.tieneSubtipo(
              subtipo,
              usuario.personaId,
            );
            if (!yaTiene) {
              await registrarSubtipoSiCorresponde(
                repos,
                asignacion,
                usuario.personaId,
              );
            }
            await crearAsignacion(repos.usuarioRol);
          });
          return;
        }

        await crearAsignacion(usuarioRolRepository);
      } catch (error) {
        if (isUniqueViolation(error, INDICE_USUARIO_ROL)) {
          throw new AppError(
            409,
            'ROL_YA_ASIGNADO',
            `El usuario ya tiene el rol "${asignacion.rolNombre}" en este ámbito.`,
          );
        }
        throw error;
      }
    },

    async quitarRol(actor, idUsuario, idAsignacion) {
      const asignacion =
        await usuarioRolRepository.buscarAsignacionPorId(idAsignacion);
      if (
        !asignacion ||
        asignacion.idUsuario !== idUsuario ||
        asignacion.fechaBaja
      ) {
        throw new AppError(
          404,
          'ASIGNACION_NO_ENCONTRADA',
          'La asignación no existe o ya fue revocada.',
        );
      }

      const nivelDelActorActual = nivelDelActor(actor);
      const nivelDeLaAsignacion = nivelRol(asignacion.rolNombre);

      if (!esSuperAdminGlobal(actor)) {
        if (!actor.idHospitalActivo) {
          throw new AppError(
            403,
            'HOSPITAL_SIN_ASIGNAR',
            'No tenés un hospital asignado.',
          );
        }
        if (
          asignacion.idHospital !== null &&
          asignacion.idHospital !== actor.idHospitalActivo
        ) {
          throw new AppError(
            403,
            'ASIGNACION_FUERA_DE_ALCANCE',
            'No podés modificar asignaciones de otro hospital.',
          );
        }
        if (asignacion.idHospital === null) {
          // Los roles globales no pertenecen a un hospital: el alcance se
          // valida contra las demás asignaciones del objetivo.
          const delObjetivo =
            await usuarioRolRepository.listarAsignacionesActivas(idUsuario);
          if (
            !delObjetivo.some((a) => a.idHospital === actor.idHospitalActivo)
          ) {
            throw new AppError(
              403,
              'ASIGNACION_FUERA_DE_ALCANCE',
              'El usuario no pertenece a tu hospital.',
            );
          }
        }
      }

      // No se revoca un rol de jerarquía mayor a la del actor.
      if (nivelDeLaAsignacion < nivelDelActorActual) {
        throw new AppError(
          403,
          'ROL_JERARQUIA_INSUFICIENTE',
          'No podés revocar un rol de jerarquía mayor a la tuya.',
        );
      }

      // Nadie se quita a sí mismo su rol de mayor jerarquía.
      if (
        actor.usuarioId === idUsuario &&
        nivelDeLaAsignacion === nivelDelActorActual
      ) {
        throw new AppError(
          403,
          'AUTO_ROL_MAYOR',
          'No podés quitarte tu rol de mayor jerarquía.',
        );
      }

      const activasDelObjetivo =
        await usuarioRolRepository.listarAsignacionesActivas(idUsuario);
      if (
        activasDelObjetivo.some(
          (a) => nivelRol(a.rolNombre) < nivelDeLaAsignacion,
        )
      ) {
        throw new AppError(
          403,
          'OBJETIVO_CON_ROL_SUPERIOR',
          'El usuario tiene un rol de mayor jerarquía que el que intentás revocar.',
        );
      }

      // Misma jerarquía: manda la antigüedad de la asignación del mismo rol y
      // ámbito. El actor debe haberla obtenido antes que el objetivo.
      if (nivelDeLaAsignacion === nivelDelActorActual) {
        const propia = await usuarioRolRepository.buscarAsignacionActivaPorRol(
          actor.usuarioId,
          asignacion.idRol,
          asignacion.idHospital,
        );
        if (!propia) {
          throw new AppError(
            403,
            'ROL_JERARQUIA_INSUFICIENTE',
            'No tenés ese rol en el mismo ámbito para poder revocarlo.',
          );
        }
        if (propia.fechaAlta.getTime() >= asignacion.fechaAlta.getTime()) {
          throw new AppError(
            403,
            'ANTIGUEDAD_INSUFICIENTE',
            'Solo podés revocar ese rol si lo obtuviste antes que el usuario.',
          );
        }
      }

      const total =
        await usuarioRolRepository.contarAsignacionesActivas(idUsuario);
      if (total <= 1) {
        throw new AppError(
          422,
          'ULTIMO_ROL',
          'No podés revocar la última asignación activa de la cuenta.',
        );
      }

      await usuarioRolRepository.revocarAsignacion(
        idAsignacion,
        actor.usuarioId,
      );
    },

    async darDeBaja(actor, id) {
      if (!esSuperAdminGlobal(actor)) {
        throw new AppError(
          403,
          'SOLO_SUPER_ADMIN',
          'Solo un SUPER_ADMIN puede habilitar o deshabilitar cuentas.',
        );
      }

      if (actor.usuarioId === id) {
        throw new AppError(
          422,
          'AUTO_BAJA',
          'No podés darte de baja a vos mismo.',
        );
      }

      const usuario = await repository.buscarActivoPorId(id);
      if (!usuario) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe o ya está dado de baja.',
        );
      }

      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(id);
      const hospitalesMedico = [
        ...new Set(
          asignaciones
            .filter((a) => a.rolNombre === ROLES.MEDICO && a.idHospital)
            .map((a) => a.idHospital!),
        ),
      ];

      return transaction(async (repos) => {
        await repos.usuario.darDeBaja(id);

        for (const idHospital of hospitalesMedico) {
          const estadosPendientes = ['disponible', 'solicitado', 'en_espera'];

          const turnosPendientes = await repos.tx
            .select({ id: turno.id })
            .from(turno)
            .innerJoin(medico, eq(turno.idPersona, medico.idPersona))
            .where(
              and(
                eq(turno.idHospital, idHospital),
                eq(medico.idPersona, usuario.personaId),
                isNull(turno.fechaBaja),
              ),
            );

          for (const t of turnosPendientes) {
            const estadoActual = await repos.tx
              .select({ estado: estadoTurno.estado })
              .from(estadoTurno)
              .where(
                and(
                  eq(estadoTurno.idTurno, t.id),
                  isNull(estadoTurno.fechaBaja),
                ),
              )
              .orderBy(desc(estadoTurno.numero))
              .limit(1);

            if (
              estadoActual.length > 0 &&
              estadosPendientes.includes(estadoActual[0].estado)
            ) {
              await repos.tx.insert(estadoTurno).values({
                idTurno: t.id,
                idUsuario: actor.usuarioId,
                idPaciente: null,
                estado: 'cancelado',
              });
            }
          }
        }
      });
    },

    async reactivar(actor, id) {
      if (!esSuperAdminGlobal(actor)) {
        throw new AppError(
          403,
          'SOLO_SUPER_ADMIN',
          'Solo un SUPER_ADMIN puede habilitar o deshabilitar cuentas.',
        );
      }

      const usuario = await repository.buscarActivoPorId(id);
      if (usuario) {
        throw new AppError(409, 'USUARIO_ACTIVO', 'El usuario ya está activo.');
      }

      return transaction(async (repos) => {
        const [usuarioBaja] = await repos.tx
          .select({ id: usuarioTable.id, personaId: usuarioTable.idPersona })
          .from(usuarioTable)
          .where(
            and(
              eq(usuarioTable.id, id),
              sql`${usuarioTable.fechaBaja} IS NOT NULL`,
            ),
          )
          .limit(1);

        if (!usuarioBaja) {
          throw new AppError(
            404,
            'USUARIO_NO_ENCONTRADO',
            'El usuario no existe o no está dado de baja.',
          );
        }

        const [personaData] = await repos.tx
          .select({
            email: personaTable.email,
            numeroDocumento: personaTable.numeroDocumento,
          })
          .from(personaTable)
          .where(eq(personaTable.id, usuarioBaja.personaId))
          .limit(1);

        if (personaData && personaData.email) {
          const emailExiste = await personaRepository.buscarPorEmailExcluyendo(
            personaData.email,
            usuarioBaja.personaId,
          );
          if (emailExiste) {
            throw new AppError(
              409,
              'EMAIL_OCUPADO',
              'El email ya está en uso por otra persona.',
            );
          }

          const docExiste = await personaRepository.buscarPorNumeroDocumento(
            personaData.numeroDocumento,
          );
          if (docExiste && docExiste.id !== usuarioBaja.personaId) {
            throw new AppError(
              409,
              'DOCUMENTO_OCUPADO',
              'El número de documento ya está en uso por otra persona.',
            );
          }
        }

        await repos.usuario.reactivar(id);
      });
    },

    async resetearPassword(actor, id, input) {
      await validarAlcanceSobreUsuario(actor, id);

      const usuario = await repository.buscarActivoPorId(id);
      if (!usuario) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe o está dado de baja.',
        );
      }

      const passwordHash = await hasher.hash(input.password);
      await repository.resetearPassword(id, passwordHash);
    },
  };
}
