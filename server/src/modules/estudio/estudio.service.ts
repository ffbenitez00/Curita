import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import { isForeignKeyViolation } from '../../lib/pg-error.js';
import { ROLES } from '../rol/rol.constants.js';
import {
  MAX_ARCHIVOS_ESTUDIO,
  MAX_BYTES_ARCHIVO,
  MAX_BYTES_ESTUDIO,
  estudioArchivos,
  type ArchivoSubido,
  type EstudioArchivos,
} from './estudio.archivos.js';
import type {
  ActualizarEstudioInput,
  CrearEstudioInput,
  EstadoEstudio,
  EstadoEstudioActual,
  EstudioDetalle,
  EstudioFila,
  EstudioRepository,
  ListarEstudioInput,
} from './estudio.repository.js';
import { ESTADO_INICIAL_ESTUDIO } from './estudio.repository.js';
import type {
  ActualizarEstudioBody,
  CrearEstudioBody,
} from './estudio.schemas.js';

/**
 * Transiciones permitidas. El enum no tiene `cancelable` (ver
 * `estado_estudio_enum`), asi que la cadena es estricta: un estudio no puede
 * saltear la revision ni volver atras.
 */
const TRANSICIONES: Record<EstadoEstudio, EstadoEstudio[]> = {
  pendiente: ['en_revision'],
  // La verificacion termina en dos resultados posibles: aprobado (materializa
  // las condiciones del paciente) o rechazado (no cuenta para el motor).
  en_revision: ['aceptado', 'rechazado'],
  aceptado: [],
  rechazado: [],
};

// Nombres de constraints generados por drizzle en la migracion 0006.
const FK_ESTUDIO_PACIENTE = 'estudio_id_paciente_paciente_id_persona_fk';
const FK_ESTUDIO_HOSPITAL = 'estudio_id_hospital_hospital_id_fk';
const FK_ESTUDIO_CONDICION = 'estudio_condicion_id_condicion_condicion_id_fk';
const FK_ESTADO_ESTUDIO = 'estado_estudio_id_estudio_estudio_id_fk';
const FK_ESTADO_USUARIO = 'estado_estudio_id_usuario_usuario_id_fk';

export type ListarEstudiosResultado = {
  filas: EstudioFila[];
  total: number;
};

export type DescargaAdjunto = {
  ruta: string;
  nombreOriginal: string;
  mime: string;
  tamano: number;
};

export interface EstudioService {
  listar(
    actor: ActorHospital,
    input: ListarEstudioInput,
  ): Promise<ListarEstudiosResultado>;
  listarCondicionesActivas(): Promise<
    Awaited<ReturnType<EstudioRepository['listarCondicionesActivas']>>
  >;
  obtener(actor: ActorHospital, idEstudio: string): Promise<EstudioDetalle>;
  crear(
    actor: ActorHospital,
    input: CrearEstudioBody,
    archivos?: ArchivoSubido[],
  ): Promise<{ id: string }>;
  actualizar(
    actor: ActorHospital,
    idEstudio: string,
    input: ActualizarEstudioBody,
    archivos?: ArchivoSubido[],
  ): Promise<EstudioDetalle>;
  eliminar(actor: ActorHospital, idEstudio: string): Promise<void>;
  descargarAdjunto(
    actor: ActorHospital,
    idEstudio: string,
    idAdjunto: string,
  ): Promise<DescargaAdjunto>;
  registrarEstado(input: {
    idEstudio: string;
    estado: EstadoEstudio;
    idUsuario: string;
    observacion?: string | null;
  }): Promise<EstadoEstudioActual>;
  obtenerEstadoActual(
    actor: ActorHospital,
    idEstudio: string,
  ): Promise<EstadoEstudioActual>;
}

function esPaciente(actor: ActorHospital): boolean {
  return actor.roles.includes(ROLES.PACIENTE);
}

function idPacienteDelActor(actor: ActorHospital): string {
  if (!actor.idPersona) {
    throw new AppError(
      403,
      'PACIENTE_SIN_FICHA',
      'Tu usuario no está asociado a un paciente.',
    );
  }
  return actor.idPersona;
}

function asegurarAlcance(actor: ActorHospital, estudio: EstudioDetalle): void {
  if (esPaciente(actor) && estudio.idPaciente !== actor.idPersona) {
    // 404 para no revelar la existencia de estudios de otros pacientes.
    throw new AppError(404, 'ESTUDIO_NO_ENCONTRADO', 'El estudio no existe.');
  }
}

function asegurarPropietarioPaciente(
  actor: ActorHospital,
  estudio: EstudioDetalle,
): void {
  if (!esPaciente(actor) || estudio.idPaciente !== actor.idPersona) {
    throw new AppError(404, 'ESTUDIO_NO_ENCONTRADO', 'El estudio no existe.');
  }
}

function asegurarEditable(estudio: EstudioDetalle): void {
  if (estudio.estado !== 'pendiente') {
    throw new AppError(
      409,
      'ESTUDIO_NO_EDITABLE',
      'Solo podés editar o eliminar un estudio pendiente.',
    );
  }
}

function deduplicar(ids: string[]): string[] {
  return [...new Set(ids)];
}

function tamanoTotal(adjuntos: Array<{ tamano: number }>): number {
  return adjuntos.reduce((suma, adjunto) => suma + adjunto.tamano, 0);
}

function validarArchivosEntrantes(archivos: ArchivoSubido[]): number {
  if (archivos.length > MAX_ARCHIVOS_ESTUDIO) {
    throw new AppError(
      400,
      'ARCHIVOS_DEMASIADOS',
      'Podés subir hasta 10 archivos por estudio.',
    );
  }
  for (const archivo of archivos) {
    if (archivo.size > MAX_BYTES_ARCHIVO) {
      throw new AppError(
        400,
        'ARCHIVO_TAMANO',
        'Cada archivo puede pesar hasta 20 MB.',
      );
    }
  }
  return archivos.reduce((suma, archivo) => suma + archivo.size, 0);
}

export function createEstudioService({
  repository,
  archivos = estudioArchivos,
}: {
  repository: EstudioRepository;
  archivos?: EstudioArchivos;
}): EstudioService {
  async function validarCondiciones(ids: string[]): Promise<string[]> {
    const unicas = deduplicar(ids);
    if (unicas.length === 0) {
      throw new AppError(
        400,
        'CONDICION_REQUERIDA',
        'Seleccioná al menos una condición.',
      );
    }
    const invalidas = await repository.condicionesInvalidas(unicas);
    if (invalidas.length > 0) {
      throw new AppError(
        400,
        'CONDICION_INVALIDA',
        'Alguna de las condiciones indicadas no existe o está dada de baja.',
      );
    }
    return unicas;
  }

  async function obtenerYValidar(
    actor: ActorHospital,
    idEstudio: string,
  ): Promise<EstudioDetalle> {
    const estudio = await repository.obtener(idEstudio);
    if (!estudio) {
      throw new AppError(404, 'ESTUDIO_NO_ENCONTRADO', 'El estudio no existe.');
    }
    asegurarAlcance(actor, estudio);
    return estudio;
  }

  return {
    async listar(actor, input) {
      // Un PACIENTE solo ve sus propios estudios: se descarta el `idPaciente`
      // del query en vez de rechazarlo, para no filtrar que el filtro exists.
      const idPaciente = esPaciente(actor)
        ? (actor.idPersona ?? undefined)
        : input.idPaciente;

      if (esPaciente(actor) && !idPaciente) {
        throw new AppError(
          403,
          'PACIENTE_SIN_FICHA',
          'Tu usuario no está asociado a un paciente.',
        );
      }

      return repository.listar({ ...input, idPaciente });
    },

    async listarCondicionesActivas() {
      return repository.listarCondicionesActivas();
    },

    async obtener(actor, idEstudio) {
      return obtenerYValidar(actor, idEstudio);
    },

    async crear(actor, input, archivosSubidos = []) {
      const paciente = esPaciente(actor);
      const idPaciente = paciente
        ? idPacienteDelActor(actor)
        : input.idPaciente;
      if (!idPaciente) {
        throw new AppError(
          400,
          'PACIENTE_REQUERIDO',
          'Indicá el paciente del estudio.',
        );
      }

      const idCondiciones = await validarCondiciones(input.idCondiciones ?? []);
      const totalEntrante = validarArchivosEntrantes(archivosSubidos);
      if (totalEntrante > MAX_BYTES_ESTUDIO) {
        throw new AppError(
          400,
          'ESTUDIO_TAMANO',
          'El estudio no puede superar los 50 MB en total.',
        );
      }
      if (paciente && archivosSubidos.length === 0) {
        throw new AppError(
          400,
          'ARCHIVO_REQUERIDO',
          'Adjuntá al menos un archivo.',
        );
      }

      const guardados = await archivos.guardar(archivosSubidos);
      const datos: CrearEstudioInput = {
        idPaciente,
        // Un estudio del paciente no pertenece a un hospital: queda visible
        // para cualquier hospital que atienda a esa persona.
        idHospital: paciente
          ? null
          : resolverHospital(actor, input.idHospital ?? null),
        descripcion: input.descripcion,
        fechaEstudio: input.fechaEstudio ?? null,
        observaciones: input.observaciones ?? null,
        adjuntoUrl: input.adjuntoUrl ?? null,
        idCondiciones,
        adjuntos: guardados,
        idUsuario: actor.usuarioId,
      };

      try {
        return await repository.crear(datos);
      } catch (error) {
        await archivos.eliminar(guardados.map((adjunto) => adjunto.clave));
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

    async actualizar(actor, idEstudio, input, archivosSubidos = []) {
      const estudio = await obtenerYValidar(actor, idEstudio);
      asegurarPropietarioPaciente(actor, estudio);
      asegurarEditable(estudio);

      const cambiaCampos =
        input.descripcion !== undefined ||
        input.fechaEstudio !== undefined ||
        input.observaciones !== undefined ||
        input.idCondiciones !== undefined ||
        (input.idsAdjuntosEliminar?.length ?? 0) > 0;
      if (!cambiaCampos && archivosSubidos.length === 0) {
        throw new AppError(
          400,
          'SIN_CAMBIOS',
          'Enviá al menos un cambio o un archivo.',
        );
      }

      const idCondiciones =
        input.idCondiciones === undefined
          ? undefined
          : await validarCondiciones(input.idCondiciones);

      const idsEliminar = deduplicar(input.idsAdjuntosEliminar ?? []);
      const adjuntosEliminar = estudio.adjuntos.filter((adjunto) =>
        idsEliminar.includes(adjunto.id),
      );
      if (adjuntosEliminar.length !== idsEliminar.length) {
        throw new AppError(
          400,
          'ADJUNTO_INVALIDO',
          'Alguno de los archivos indicados no pertenece al estudio.',
        );
      }

      const totalEntrante = validarArchivosEntrantes(archivosSubidos);
      const cantidadFinal =
        estudio.adjuntos.length -
        adjuntosEliminar.length +
        archivosSubidos.length;
      if (cantidadFinal > MAX_ARCHIVOS_ESTUDIO) {
        throw new AppError(
          400,
          'ARCHIVOS_DEMASIADOS',
          'Un estudio puede tener hasta 10 archivos.',
        );
      }
      if (esPaciente(actor) && cantidadFinal === 0) {
        throw new AppError(
          400,
          'ARCHIVO_REQUERIDO',
          'El estudio debe conservar al menos un archivo.',
        );
      }
      const tamanoFinal =
        tamanoTotal(estudio.adjuntos) -
        tamanoTotal(adjuntosEliminar) +
        totalEntrante;
      if (tamanoFinal > MAX_BYTES_ESTUDIO) {
        throw new AppError(
          400,
          'ESTUDIO_TAMANO',
          'El estudio no puede superar los 50 MB en total.',
        );
      }

      const guardados = await archivos.guardar(archivosSubidos);
      const cambios: ActualizarEstudioInput = {
        id: idEstudio,
        descripcion: input.descripcion,
        fechaEstudio: input.fechaEstudio,
        observaciones: input.observaciones,
        idCondiciones,
        idsAdjuntosEliminar: idsEliminar,
        adjuntosAgregar: guardados,
      };

      let resultado: Awaited<ReturnType<EstudioRepository['actualizar']>>;
      try {
        resultado = await repository.actualizar(cambios);
      } catch (error) {
        await archivos.eliminar(guardados.map((adjunto) => adjunto.clave));
        throw error;
      }

      if (!resultado) {
        await archivos.eliminar(guardados.map((adjunto) => adjunto.clave));
        throw new AppError(
          404,
          'ESTUDIO_NO_ENCONTRADO',
          'El estudio no existe.',
        );
      }
      // La base ya confirmo los cambios: si falla el borrado fisico, no se
      // revierte el estudio ni se borran los archivos nuevos.
      await archivos.eliminar(resultado.clavesEliminadas).catch((error) => {
        console.error('[estudios] no se pudieron borrar adjuntos', error);
      });

      return obtenerYValidar(actor, idEstudio);
    },

    async eliminar(actor, idEstudio) {
      const estudio = await obtenerYValidar(actor, idEstudio);
      asegurarPropietarioPaciente(actor, estudio);
      asegurarEditable(estudio);

      const resultado = await repository.darDeBaja(idEstudio);
      if (!resultado) {
        throw new AppError(
          404,
          'ESTUDIO_NO_ENCONTRADO',
          'El estudio no existe.',
        );
      }
      await archivos.eliminar(resultado.claves);
    },

    async descargarAdjunto(actor, idEstudio, idAdjunto) {
      await obtenerYValidar(actor, idEstudio);
      const adjunto = await repository.obtenerAdjunto(idEstudio, idAdjunto);
      if (!adjunto) {
        throw new AppError(
          404,
          'ADJUNTO_NO_ENCONTRADO',
          'El archivo no existe.',
        );
      }
      return {
        ruta: archivos.ruta(adjunto.clave),
        nombreOriginal: adjunto.nombreOriginal,
        mime: adjunto.mime,
        tamano: adjunto.tamano,
      };
    },

    async registrarEstado({ idEstudio, estado, idUsuario, observacion }) {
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

      if (estado === 'rechazado' && !observacion?.trim()) {
        throw new AppError(
          400,
          'OBSERVACION_REQUERIDA',
          'Indicá el motivo del rechazo.',
        );
      }

      try {
        return await repository.registrarEstado({
          idEstudio,
          idUsuario,
          estado,
          observacion: observacion?.trim() || null,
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

    async obtenerEstadoActual(actor, idEstudio) {
      await obtenerYValidar(actor, idEstudio);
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
