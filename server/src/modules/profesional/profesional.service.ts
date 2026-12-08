import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type { HospitalRepository } from '../hospital/hospital.repository.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { resolverAlcanceAsignacion } from '../rol/rol.asignacion.js';
import {
  nivelActor,
  puedeOtorgarRol,
  rolDeSubtipo,
} from '../rol/rol.jerarquia.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type { UsuarioRepository } from '../usuario/usuario.repository.js';
import type { UsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import type { PasswordHasher } from '../../lib/password.js';
import type {
  CrearEspecialidadInput,
  EstadoAsignacion,
  EstadoBajaEspecialidad,
  ListarProfesionalInput,
  ProfesionalListado,
  ProfesionalRepository,
  RegistrarProfesionalInput,
  SubtipoProfesional,
} from './profesional.repository.js';
import type {
  CrearEspecialidadBody,
  CrearProfesionalBody,
} from './profesional.schemas.js';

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

export type QuitarEspecialidadResultado = {
  idPersona: string;
  idEspecialidad: string;
  estado: EstadoBajaEspecialidad;
};

export type DisponibilidadProfesional = {
  estado:
    | 'disponible'
    | 'persona_sin_cuenta'
    | 'con_cuenta_sin_subtipo'
    | 'ya_profesional';
  persona?: {
    id: string;
    nombre: string;
    apellido: string;
    numeroDocumento: number;
  };
  idUsuario?: string;
  subtipos?: SubtipoProfesional[];
};

export interface ProfesionalService {
  listar(
    input: ListarProfesionalInput,
    actor: ActorHospital,
  ): Promise<ListarProfesionalesResultado>;
  disponibilidad(
    actor: ActorHospital,
    numeroDocumento: number,
  ): Promise<DisponibilidadProfesional>;
  crear(
    actor: ActorHospital,
    input: CrearProfesionalBody,
  ): Promise<{ idPersona: string; idUsuario?: string }>;
  registrarMedico(
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }>;
  registrarEnfermero(
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }>;
  registrarFarmaceuta(
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }>;
  asignarEspecialidad(
    input: {
      idPersona: string;
      idEspecialidad: string;
      idHospital?: string;
    },
    actor?: ActorHospital,
  ): Promise<AsignarEspecialidadResultado>;
  quitarEspecialidad(
    input: {
      idPersona: string;
      idEspecialidad: string;
      idHospital?: string;
    },
    actor?: ActorHospital,
  ): Promise<QuitarEspecialidadResultado>;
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

export type ProfesionalTxRepos = {
  profesional: ProfesionalRepository;
  persona: PersonaRepository;
  usuario: UsuarioRepository;
  rol: RolRepository;
  usuarioRol: UsuarioRolRepository;
};

/**
 * Envuelve la unidad de trabajo en una transacción. El alta DNI-primero puede
 * crear persona, usuario, subtipo y asignación de rol en el mismo commit.
 */
export type ProfesionalTransactionRunner = <T>(
  fn: (repos: ProfesionalTxRepos) => Promise<T>,
) => Promise<T>;

export function createProfesionalService({
  repository,
  personaRepository,
  usuarioRepository,
  usuarioRolRepository,
  hospitalRepository,
  hasher,
  transaction,
}: {
  repository: ProfesionalRepository;
  personaRepository: PersonaRepository;
  usuarioRepository: UsuarioRepository;
  rolRepository: RolRepository;
  usuarioRolRepository: UsuarioRolRepository;
  hospitalRepository: HospitalRepository;
  hasher: PasswordHasher;
  transaction: ProfesionalTransactionRunner;
}): ProfesionalService {
  async function registrarSubtipo(
    subtipo: SubtipoProfesional,
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }> {
    const idEspecialidades = input.idEspecialidades ?? [];

    if (subtipo !== 'medico' && idEspecialidades.length > 0) {
      throw new AppError(
        400,
        'ESPECIALIDADES_NO_APLICAN',
        'Solo los médicos pueden tener especialidades.',
      );
    }

    try {
      return await transaction((repos) =>
        repos.profesional.registrarSubtipo(subtipo, {
          idPersona: input.idPersona,
          numeroMatricula: input.numeroMatricula,
          idEspecialidades,
        }),
      );
    } catch (error) {
      throw traducirRegistro(error, subtipo) ?? error;
    }
  }

  function esSuperAdminGlobal(actor: ActorHospital): boolean {
    return actor.rolesGlobal.includes(ROLES.SUPER_ADMIN);
  }

  async function resolverHospitalListado(
    actor: ActorHospital,
    idHospital?: string,
  ): Promise<string | undefined> {
    if (idHospital) {
      if (!esSuperAdminGlobal(actor) && actor.idHospitalActivo !== idHospital) {
        throw new AppError(
          403,
          'HOSPITAL_NO_PERMITIDO',
          'No tenés autorización para operar en ese hospital.',
        );
      }
      const existe = await hospitalRepository.existeActivo(idHospital);
      if (!existe) {
        throw new AppError(
          422,
          'HOSPITAL_INVALIDO',
          'El hospital indicado no existe o está dado de baja.',
        );
      }
      return idHospital;
    }
    if (actor.idHospitalActivo) return actor.idHospitalActivo;
    return undefined;
  }

  /**
   * La gestión de especialidades es una extensión del alta de profesionales:
   * exige la misma jerarquía de la vista activa y que el médico tenga el rol
   * activo en el hospital en alcance. El actor global debe elegir hospital.
   */
  async function validarGestionEspecialidades(
    actor: ActorHospital,
    idPersona: string,
    idHospital?: string,
  ): Promise<void> {
    if (!puedeOtorgarRol(nivelActor(actor.roles), ROLES.MEDICO)) {
      throw new AppError(
        403,
        'ROL_JERARQUIA_INSUFICIENTE',
        `No podés gestionar las especialidades del rol ${ROLES.MEDICO}.`,
      );
    }

    const hospital = await resolverHospitalListado(actor, idHospital);
    if (!hospital) {
      throw new AppError(
        422,
        'HOSPITAL_REQUERIDO',
        'Indicá el hospital en el que el médico tiene el rol activo.',
      );
    }

    const usuario = await usuarioRepository.buscarPorPersona(idPersona);
    const asignaciones = usuario
      ? await usuarioRolRepository.listarAsignacionesActivas(usuario.id)
      : [];
    const medicoDelHospital = asignaciones.some(
      (a) => a.rolNombre === ROLES.MEDICO && a.idHospital === hospital,
    );
    if (!medicoDelHospital) {
      throw new AppError(
        403,
        'MEDICO_NO_HABILITADO',
        'El profesional no tiene el rol de médico activo en el hospital en alcance.',
      );
    }
  }

  async function subtiposDePersona(
    idPersona: string,
  ): Promise<SubtipoProfesional[]> {
    const [medico, enfermero, farmaceuta] = await Promise.all([
      repository.tieneSubtipo('medico', idPersona),
      repository.tieneSubtipo('enfermero', idPersona),
      repository.tieneSubtipo('farmaceuta', idPersona),
    ]);
    const subtipos: SubtipoProfesional[] = [];
    if (medico) subtipos.push('medico');
    if (enfermero) subtipos.push('enfermero');
    if (farmaceuta) subtipos.push('farmaceuta');
    return subtipos;
  }

  return {
    async listar(input, actor) {
      const idHospital = await resolverHospitalListado(actor, input.idHospital);
      return repository.listar({ ...input, idHospital });
    },

    async disponibilidad(actor, numeroDocumento) {
      await resolverHospitalListado(actor, undefined);
      const persona =
        await personaRepository.buscarPorNumeroDocumento(numeroDocumento);
      if (!persona) return { estado: 'disponible' };

      const subtipos = await subtiposDePersona(persona.id);
      const usuario = await usuarioRepository.buscarPorPersona(persona.id);
      const base = {
        persona: {
          id: persona.id,
          nombre: persona.nombre,
          apellido: persona.apellido,
          numeroDocumento: persona.numeroDocumento,
        },
        idUsuario: usuario?.id,
        subtipos,
      };

      if (!usuario) {
        return { ...base, estado: 'persona_sin_cuenta' };
      }
      if (subtipos.length > 0) {
        return { ...base, estado: 'ya_profesional' };
      }
      return { ...base, estado: 'con_cuenta_sin_subtipo' };
    },

    async crear(actor, input) {
      const rolNombre = rolDeSubtipo(input.subtipo);
      if (
        !puedeOtorgarRol(
          nivelActor([...actor.rolesGlobal, ...actor.roles]),
          rolNombre,
        )
      ) {
        throw new AppError(
          403,
          'ROL_JERARQUIA_INSUFICIENTE',
          `No podés otorgar el rol ${rolNombre}.`,
        );
      }

      const idHospital = await resolverAlcanceAsignacion({
        actor,
        rol: rolNombre,
        idHospitalSolicitado: input.idHospital,
        hospitalRepository,
      });

      return transaction(async (repos) => {
        let idPersona = input.idPersona;
        let idUsuario: string | undefined;

        if (idPersona) {
          const persona = await repos.persona.obtenerPorId(idPersona);
          if (!persona) {
            throw new AppError(
              404,
              'PERSONA_NO_ENCONTRADA',
              'La persona indicada no existe.',
            );
          }
          const usuario = await repos.usuario.buscarPorPersona(idPersona);
          if (!usuario) {
            if (!input.password) {
              throw new AppError(
                422,
                'PASSWORD_REQUERIDA',
                'La persona no tiene cuenta: indicá una contraseña para crearla.',
              );
            }
            const creado = await repos.usuario.crear({
              personaId: idPersona,
              passwordHash: await hasher.hash(input.password),
            });
            idUsuario = creado.id;
          } else if (usuario.fechaBaja) {
            throw new AppError(
              409,
              'USUARIO_INACTIVO_DETECTADO',
              'El usuario está dado de baja. Reactivalo antes de asignarle roles.',
            );
          } else {
            idUsuario = usuario.id;
          }
        } else {
          const existente = await repos.persona.buscarPorNumeroDocumento(
            input.numeroDocumento!,
          );
          if (existente) {
            throw new AppError(
              409,
              'DOCUMENTO_DUPLICADO',
              'El número de documento ya está registrado.',
            );
          }
          const existenteEmail = await repos.persona.buscarPorEmail(
            input.email!,
          );
          if (existenteEmail) {
            throw new AppError(
              409,
              'EMAIL_DUPLICADO',
              'El email ya está registrado.',
            );
          }
          const personaCreada = await repos.persona.crear({
            nombre: input.nombre!,
            apellido: input.apellido!,
            numeroDocumento: input.numeroDocumento!,
            fechaNacimiento: input.fechaNacimiento ?? '',
            sexo: input.sexo!,
            telefono: input.telefono ?? '',
            email: input.email!,
            domicilio: input.domicilio ?? '',
          });
          idPersona = personaCreada.id;
          const usuarioCreado = await repos.usuario.crear({
            personaId: idPersona,
            passwordHash: await hasher.hash(input.password!),
          });
          idUsuario = usuarioCreado.id;
        }

        const yaTieneSubtipo = await repos.profesional.tieneSubtipo(
          input.subtipo,
          idPersona!,
        );
        if (!yaTieneSubtipo) {
          try {
            await repos.profesional.registrarSubtipo(input.subtipo, {
              idPersona: idPersona!,
              numeroMatricula: input.numeroMatricula,
              idEspecialidades: input.idEspecialidades,
            });
          } catch (error) {
            throw traducirRegistro(error, input.subtipo) ?? error;
          }
        }

        const rolRow = await repos.rol.buscarPorNombre(rolNombre);
        if (!rolRow) {
          throw new AppError(
            400,
            'ROL_INVALIDO',
            `El rol "${rolNombre}" no existe.`,
          );
        }

        const asignaciones = await repos.usuarioRol.listarAsignacionesActivas(
          idUsuario!,
        );
        const yaAsignado = asignaciones.some(
          (a) => a.rolNombre === rolNombre && a.idHospital === idHospital,
        );
        if (yaAsignado && yaTieneSubtipo) {
          throw new AppError(
            409,
            'PROFESIONAL_YA_REGISTRADO',
            'El profesional ya tiene ese rol en el hospital seleccionado.',
          );
        }
        if (!yaAsignado) {
          await repos.usuarioRol.asignar({
            idUsuario: idUsuario!,
            idRol: rolRow.id,
            idHospital,
            idAsignadoPor: actor.usuarioId,
          });
        }

        return { idPersona: idPersona!, idUsuario };
      });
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

    async asignarEspecialidad(
      { idPersona, idEspecialidad, idHospital },
      actor,
    ) {
      if (actor) {
        await validarGestionEspecialidades(actor, idPersona, idHospital);
      }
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

    async quitarEspecialidad({ idPersona, idEspecialidad, idHospital }, actor) {
      if (actor) {
        await validarGestionEspecialidades(actor, idPersona, idHospital);
      }
      const estado = await repository.quitarEspecialidad({
        idPersona,
        idEspecialidad,
      });
      return { idPersona, idEspecialidad, estado };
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
