import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import {
  estadoTurno,
  medico,
  turno,
  persona as personaTable,
  usuario as usuarioTable,
} from '../../db/schema/index.js';

import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import type { PasswordHasher } from '../../lib/password.js';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import { ROLES } from '../rol/rol.constants.js';
import {
  type ProfesionalRepository,
  type SubtipoProfesional,
} from '../profesional/profesional.repository.js';
import type {
  UsuarioActivo,
  UsuarioCreado,
  UsuarioListado,
  UsuarioRepository,
} from './usuario.repository.js';
import type {
  AsignacionActiva,
  UsuarioRolRepository,
} from './usuarioRol.repository.js';
import type {
  ActualizarPersonaInput,
  PersonaCreada,
  PersonaRepository,
} from '../persona/persona.repository.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type { ListarUsuariosQuery } from './usuario.schemas.js';
import type { TransactionRunner } from './usuario.dependencies.js';
import {
  ROLES_ASIGNABLES,
  ROLES_PROFESIONALES,
  type MatriculasPorRol,
  type RolAsignable,
  type RolProfesional,
} from './usuario.schemas.js';

const FK_PERSONA_USUARIO = 'usuario_id_persona_persona_id_fk';
const INDICE_EMAIL_LOWER = 'persona_email_lower_idx';
const INDICE_DOCUMENTO = 'persona_numero_documento_key';
const INDICE_USUARIO_ROL = 'usuario_rol_asignacion_activa_idx';

export type ListarUsuariosResultado = {
  items: UsuarioListado[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
};

export type UsuarioDetalle = UsuarioActivo & {
  fechaBaja: Date | null;
  roles: AsignacionActiva[];
};

export type CrearUsuarioPersonaInput = {
  nombre: string;
  apellido: string;
  numeroDocumento: string; // Se recibe como string del formulario, se convierte a number
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  email: string;
  domicilio: string | null;
};

export interface UsuarioService {
  listar(
    actor: ActorHospital,
    query: ListarUsuariosQuery,
  ): Promise<ListarUsuariosResultado>;
  obtener(id: string): Promise<UsuarioDetalle | undefined>;
  crear(
    actor: ActorHospital,
    input: {
      persona: CrearUsuarioPersonaInput;
      password: string;
      roles: RolAsignable[];
      matriculas?: MatriculasPorRol;
    },
  ): Promise<{ id: string }>;
  actualizar(
    actor: ActorHospital,
    id: string,
    input: {
      persona: ActualizarPersonaInput;
    },
  ): Promise<void>;
  agregarRol(
    actor: ActorHospital,
    idUsuario: string,
    input: { rol: RolAsignable; numeroMatricula?: string },
  ): Promise<void>;
  quitarRol(
    actor: ActorHospital,
    idUsuario: string,
    idRol: RolAsignable,
    idHospital: string | null,
  ): Promise<void>;
  darDeBaja(actor: ActorHospital, id: string): Promise<void>;
  reactivar(actor: ActorHospital, id: string): Promise<void>;
}

export function createUsuarioService({
  transaction,
  repository,
  usuarioRolRepository,
  personaRepository,
  rolRepository,
  profesionalRepository,
  hasher,
}: {
  transaction: TransactionRunner;
  repository: UsuarioRepository;
  usuarioRolRepository: UsuarioRolRepository;
  personaRepository: PersonaRepository;
  rolRepository: RolRepository;
  profesionalRepository: ProfesionalRepository;
  hasher: PasswordHasher;
}): UsuarioService {
  /**
   * Valida que el actor tenga alcance sobre el hospital solicitado.
   * Si es SUPER_ADMIN global, pasa. Si no, verifica asignación en el hospital.
   */
  function validarAlcanceHospital(
    actor: ActorHospital,
    idHospital: string,
  ): void {
    const esSuperAdminGlobal = actor.rolesGlobal.includes(ROLES.SUPER_ADMIN);
    if (esSuperAdminGlobal) {
      return;
    }
    if (!actor.idHospitalActivo || actor.idHospitalActivo !== idHospital) {
      throw new AppError(
        403,
        'HOSPITAL_NO_PERMITIDO',
        'No tenés autorización para operar en ese hospital.',
      );
    }
  }

  /**
   * Mapea rol de API a subtipo profesional
   */
  function rolASubtipo(rol: RolAsignable): SubtipoProfesional | null {
    switch (rol) {
      case ROLES.MEDICO:
        return 'medico';
      case ROLES.ENFERMERO:
        return 'enfermero';
      case ROLES.FARMACEUTA:
        return 'farmaceuta';
      default:
        return null;
    }
  }

  /**
   * Valida que el rol sea asignable via API
   */
  function validarRolAsignable(rol: string): asserts rol is RolAsignable {
    if (!ROLES_ASIGNABLES.includes(rol as RolAsignable)) {
      throw new AppError(
        422,
        'ROL_NO_ASIGNABLE',
        `El rol "${rol}" no puede asignarse via API.`,
      );
    }
  }

  return {
    async listar(actor, query) {
      validarAlcanceHospital(actor, query.hospitalId);

      return repository.listarPorHospital(query.hospitalId, query);
    },

    async obtener(id) {
      const usuario = await repository.buscarActivoPorId(id);
      if (!usuario) {
        return undefined;
      }
      const asignaciones = await usuarioRolRepository.listarPorUsuario(id);
      return {
        ...usuario,
        fechaBaja: null,
        roles: asignaciones.map((a) => ({
          idRol: a.idRol,
          rolNombre: a.rolNombre,
          idHospital: a.idHospital,
        })),
      };
    },

    async crear(actor, input) {
      const { persona, password, roles, matriculas } = input;

      // Validar roles
      for (const rol of roles) {
        validarRolAsignable(rol);
      }

      // Verificar si hay roles profesionales. `Set` por si el request repite
      // un rol: cada subtipo se registra una sola vez.
      const rolesProfesionales = [
        ...new Set(
          roles.filter((r): r is RolProfesional =>
            (ROLES_PROFESIONALES as readonly string[]).includes(r),
          ),
        ),
      ];

      // Cada rol profesional exige su propia matricula (el alta puede tener
      // varias profesiones a la vez). El schema ya valida esto, pero el
      // service no confia en el request.
      for (const rol of rolesProfesionales) {
        if (!matriculas?.[rol]?.trim()) {
          throw new AppError(
            422,
            'MATRICULA_REQUERIDA',
            `El número de matrícula es obligatorio para el rol ${rol}.`,
          );
        }
      }

      // Validar alcance del hospital
      const idHospital = actor.idHospitalActivo;
      if (!idHospital) {
        throw new AppError(
          403,
          'HOSPITAL_SIN_ASIGNAR',
          'No tenés un hospital asignado.',
        );
      }

      return transaction(async (tx) => {
        // 1. Crear persona
        let personaCreada: PersonaCreada;
        try {
          personaCreada = await tx.persona.crear({
            nombre: persona.nombre,
            apellido: persona.apellido,
            numeroDocumento: Number(persona.numeroDocumento),
            fechaNacimiento:
              persona.fechaNacimiento ?? new Date().toISOString().split('T')[0],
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

        // 2. Crear usuario
        let usuarioCreado: UsuarioCreado;
        try {
          usuarioCreado = await tx.usuario.crear({
            personaId: personaCreada.id,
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

        // 3. Asignar roles
        for (const rol of roles) {
          const rolRow = await tx.rol.buscarPorNombre(rol);
          if (!rolRow) {
            throw new AppError(
              400,
              'ROL_INVALIDO',
              `El rol "${rol}" no existe.`,
            );
          }

          try {
            await tx.usuarioRol.asignar({
              idUsuario: usuarioCreado.id,
              idRol: rolRow.id,
              // Todos los roles quedan scoped al hospital: uno global seria
              // acceso en todos los hospitales y ademas el usuario no
              // apareceria en el listado del hospital donde se lo creo.
              idHospital,
            });
          } catch (error) {
            if (isUniqueViolation(error, INDICE_USUARIO_ROL)) {
              continue;
            }
            throw error;
          }
        }

        // 4. Crear profesional + subtipo por cada rol profesional, cada uno
        //    con su matricula. Usa el repositorio de la transaccion: si el
        //    alta falla, no queda ni la persona ni la fila en `profesional`.
        for (const rol of rolesProfesionales) {
          await tx.profesional.registrarSubtipo(rolASubtipo(rol)!, {
            idPersona: personaCreada.id,
            numeroMatricula: matriculas![rol]!.trim(),
            idEspecialidades: [],
          });
        }

        return { id: usuarioCreado.id };
      });
    },

    async actualizar(actor, id, input) {
      validarAlcanceHospital(actor, actor.idHospitalActivo!);

      const usuario = await repository.buscarActivoPorId(id);
      if (!usuario) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe.',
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
      const { rol, numeroMatricula } = input;
      validarRolAsignable(rol);
      validarAlcanceHospital(actor, actor.idHospitalActivo!);

      const usuario = await repository.buscarActivoPorId(idUsuario);
      if (!usuario) {
        throw new AppError(
          404,
          'USUARIO_NO_ENCONTRADO',
          'El usuario no existe.',
        );
      }

      const rolRow = await rolRepository.buscarPorNombre(rol);
      if (!rolRow) {
        throw new AppError(400, 'ROL_INVALIDO', `El rol "${rol}" no existe.`);
      }

      // El rol se asigna en el hospital activo, no global: asignar en `null`
      // daria acceso en todos los hospitales (escalada de privilegios).
      const idHospital = actor.idHospitalActivo!;

      try {
        await usuarioRolRepository.asignar({
          idUsuario,
          idRol: rolRow.id,
          idHospital,
        });
      } catch (error) {
        if (isUniqueViolation(error, INDICE_USUARIO_ROL)) {
          throw new AppError(
            409,
            'ROL_YA_ASIGNADO',
            `El usuario ya tiene el rol "${rol}" en este ámbito.`,
          );
        }
        throw error;
      }

      if (
        ROLES_PROFESIONALES.includes(
          rol as (typeof ROLES_PROFESIONALES)[number],
        )
      ) {
        const subtipo = rolASubtipo(rol)!;
        if (!numeroMatricula) {
          throw new AppError(
            422,
            'MATRICULA_REQUERIDA',
            'El número de matrícula es obligatorio para roles profesionales.',
          );
        }
        try {
          await profesionalRepository.registrarSubtipo(subtipo, {
            idPersona: usuario.personaId,
            numeroMatricula,
            idEspecialidades: [],
          });
        } catch (error) {
          await usuarioRolRepository.darDeBajaAsignacion(
            idUsuario,
            rolRow.id,
            idHospital,
          );
          throw error;
        }
      }
    },

    async quitarRol(actor, idUsuario, idRol, idHospital) {
      validarRolAsignable(idRol);
      validarAlcanceHospital(actor, actor.idHospitalActivo!);

      if (actor.usuarioId === idUsuario) {
        const asignaciones =
          await usuarioRolRepository.listarAsignacionesActivas(idUsuario);
        const rolesEnHospital = idHospital
          ? asignaciones.filter((a) => a.idHospital === idHospital)
          : asignaciones.filter((a) => a.idHospital === null);

        if (
          rolesEnHospital.length <= 1 &&
          rolesEnHospital.some((a) => a.rolNombre === idRol)
        ) {
          throw new AppError(
            422,
            'ULTIMO_ROL',
            'No podés quitarte tu único rol en este hospital.',
          );
        }
      }

      const rolRow = await rolRepository.buscarPorNombre(idRol);
      if (!rolRow) {
        throw new AppError(400, 'ROL_INVALIDO', `El rol "${idRol}" no existe.`);
      }

      await usuarioRolRepository.darDeBajaAsignacion(
        idUsuario,
        rolRow.id,
        idHospital,
      );
    },

    async darDeBaja(actor, id) {
      validarAlcanceHospital(actor, actor.idHospitalActivo!);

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
          'El usuario no existe.',
        );
      }

      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(id);
      const rolesProfesionalesEnHospital = asignaciones.filter(
        (a) =>
          a.idHospital === actor.idHospitalActivo &&
          ROLES_PROFESIONALES.includes(
            a.rolNombre as (typeof ROLES_PROFESIONALES)[number],
          ),
      );

      return transaction(async (repos) => {
        await repos.usuario.darDeBaja(id);

        if (rolesProfesionalesEnHospital.length > 0) {
          const idPersona = usuario.personaId;
          const estadosPendientes = ['disponible', 'solicitado', 'en_espera'];

          const turnosPendientes = await repos.tx
            .select({ id: turno.id })
            .from(turno)
            .innerJoin(medico, eq(turno.idPersona, medico.idPersona))
            .where(
              and(
                eq(turno.idHospital, actor.idHospitalActivo!),
                eq(medico.idPersona, idPersona),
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
                idConsultorio: null,
                estado: 'cancelado',
              });
            }
          }
        }
      });
    },

    async reactivar(actor, id) {
      validarAlcanceHospital(actor, actor.idHospitalActivo!);

      const usuario = await repository.buscarActivoPorId(id);
      if (usuario) {
        throw new AppError(409, 'USUARIO_ACTIVO', 'El usuario ya está activo.');
      }

      // Buscar usuario dado de baja usando transacción para acceso directo a BD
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

        // Verificar email y documento libres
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

        await repository.reactivar(id);
      });
    },
  };
}
