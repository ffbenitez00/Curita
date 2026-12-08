import type { ActorHospital } from '../../lib/auth-context.js';
import { hoyGmt3 } from '../../lib/fecha-hora.js';
import { AppError } from '../../lib/http-error.js';
import {
  isCheckViolation,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type {
  AlertasReceta,
  EstadoLote,
  EstadoLoteActual,
  EstadoReceta,
  EstadoRecetaActual,
  LoteListado,
  LoteRepository,
  RecetaDetalle,
  RecetaListado,
  StockLote,
} from './lote.repository.js';
import type {
  ActualizarLoteBody,
  ActualizarRecetaBody,
  AlertasRecetaQuery,
  CrearLoteBody,
  CrearRecetaBody,
  CrearRecetasLoteBody,
  DispensarRecetaBody,
  ListarLotesQuery,
  ListarMisEmisionesQuery,
  ListarMisRecetasQuery,
  ListarRecetasQuery,
  RegistrarEstadoLoteBody,
  RegistrarEstadoRecetaBody,
  StockLotesQuery,
} from './lote.schemas.js';

/**
 * Transiciones permitidas. `descartado` y `consumido` son terminales; de un lote
 * `disponible` se puede pasar a `vencido`, `defectuoso` o `descartado`, y de
 * `vencido` o `defectuoso` solo a `descartado` (un lote vencido no se consume).
 */
const TRANSICIONES_LOTE: Record<EstadoLote, EstadoLote[]> = {
  disponible: ['vencido', 'defectuoso', 'descartado'],
  vencido: ['descartado'],
  defectuoso: ['descartado'],
  descartado: [],
  consumido: [],
};

// `vencida` y `consumida` son terminales. Sin esta cadena una receta consumida
// podria volver a usarse para justificar otro retiro de stock.
const TRANSICIONES_RECETA: Record<EstadoReceta, EstadoReceta[]> = {
  disponible: ['consumida', 'vencida'],
  consumida: [],
  vencida: [],
};

// Nombres de constraints generados por drizzle en la migracion 0008.
const FK_LOTE_HOSPITAL = 'lote_id_hospital_hospital_id_fk';
const FK_LOTE_FARMACO = 'lote_id_farmaco_farmaco_id_fk';
const FK_ESTADO_LOTE = 'estado_lote_id_lote_lote_id_fk';
const FK_ESTADO_LOTE_USUARIO = 'estado_lote_id_usuario_usuario_id_fk';
const FK_RECETA_PACIENTE = 'receta_id_paciente_paciente_id_persona_fk';
const FK_RECETA_MEDICO = 'receta_id_persona_medico_id_persona_fk';
const FK_RECETA_FARMACO = 'receta_id_farmaco_farmaco_id_fk';
const FK_RECETA_HOSPITAL = 'receta_id_hospital_hospital_id_fk';
const FK_ESTADO_RECETA = 'estado_receta_id_receta_receta_id_fk';
const FK_ESTADO_RECETA_USUARIO = 'estado_receta_id_usuario_usuario_id_fk';
const CHECK_CANTIDAD_LOTE = 'lote_cantidad_coherente_check';
const UNIQUE_CODIGO_LOTE = 'lote_hospital_codigo_lote_uidx';

/** Un lote puede no tener fecha de fabricación: `null` llega intacto a Drizzle. */
function aFechaFabricacion(valor: string | null | undefined): Date | null {
  return valor ? new Date(`${valor}T00:00:00`) : null;
}

export type ListarLotesResultado = { filas: LoteListado[]; total: number };
export type RecetaListadoConAcciones = RecetaListado & {
  puedeEditar: boolean;
  puedeDarDeBaja: boolean;
};
export type ListarRecetasResultado = {
  filas: RecetaListadoConAcciones[];
  total: number;
  totalPacientes?: number;
};

export interface LoteService {
  listar(
    actor: ActorHospital,
    input: ListarLotesQuery,
  ): Promise<ListarLotesResultado>;
  /** Stock dispensable de un fármaco en el hospital activo, por vencimiento. */
  listarStock(
    actor: ActorHospital,
    input: StockLotesQuery,
  ): Promise<{ lotes: StockLote[]; totalDisponible: number }>;
  listarRecetas(
    actor: ActorHospital,
    input: ListarRecetasQuery,
    /**
     * Permisos resueltos del actor (`res.locals.permisos`): con
     * `recetas.ver_todos` lee todas las recetas del hospital; con solo
     * `recetas.ver` solo las propias.
     */
    permisos: string[],
  ): Promise<ListarRecetasResultado>;
  /**
   * Alertas de seguridad para una prescripción: condiciones vigentes y recetas
   * activas del paciente que interactúan con el fármaco elegido.
   */
  obtenerAlertasReceta(
    actor: ActorHospital,
    input: AlertasRecetaQuery,
  ): Promise<AlertasReceta>;
  /**
   * Portal del paciente: sus recetas emitidas en cualquier hospital. El
   * paciente sale del actor, nunca de un `idPaciente` del query.
   */
  listarMisRecetas(
    actor: ActorHospital,
    input: ListarMisRecetasQuery,
  ): Promise<ListarRecetasResultado>;
  /**
   * Vista de emisiones: el médico ve solo las suyas en todos los hospitales;
   * quien tiene `recetas.ver_todos` puede pedir las de un médico concreto con
   * `input.idPersona`. El hospital del query es un filtro opcional.
   */
  listarMisEmisiones(
    actor: ActorHospital,
    input: ListarMisEmisionesQuery,
    permisos: string[],
  ): Promise<ListarRecetasResultado>;
  crear(actor: ActorHospital, input: CrearLoteBody): Promise<{ id: string }>;
  actualizar(
    actor: ActorHospital,
    input: { idLote: string } & ActualizarLoteBody,
  ): Promise<{ id: string }>;
  registrarEstadoLote(
    actor: ActorHospital,
    input: { idLote: string } & RegistrarEstadoLoteBody,
  ): Promise<EstadoLoteActual>;
  obtenerEstadoLoteActual(
    actor: ActorHospital,
    idLote: string,
  ): Promise<EstadoLoteActual>;
  crearReceta(
    actor: ActorHospital,
    input: CrearRecetaBody,
  ): Promise<{ id: string }>;
  /** Alta atómica de todas las recetas de una consulta. */
  crearRecetas(
    actor: ActorHospital,
    input: CrearRecetasLoteBody,
  ): Promise<{ ids: string[] }>;
  /** Edición de una receta propia, disponible y sin retiros. */
  actualizarReceta(
    actor: ActorHospital,
    input: { idReceta: string } & ActualizarRecetaBody,
  ): Promise<{ id: string }>;
  /** Baja lógica de una receta propia y disponible. */
  darDeBajaReceta(actor: ActorHospital, idReceta: string): Promise<void>;
  /**
   * Detalle para imprimir de una receta puntual. Alcance: mismo que
   * `listarRecetas` — `recetas.ver_todos` ve cualquiera del hospital (validado
   * con `exigirHospital`); con solo `recetas.ver` la receta tiene que ser del
   * propio paciente o del médico que la emitió.
   */
  obtenerRecetaDetalle(
    actor: ActorHospital,
    idReceta: string,
    permisos: string[],
  ): Promise<RecetaDetalle>;
  registrarEstadoReceta(
    actor: ActorHospital,
    input: { idReceta: string } & RegistrarEstadoRecetaBody,
  ): Promise<EstadoRecetaActual>;
  /**
   * Dispensacion por receta: el farmaceutico elige el lote y la cantidad. El
   * retiro descuenta stock y queda ligado a la receta; cuando agota las unidades
   * pendientes la receta pasa a `consumida`.
   */
  dispensarReceta(
    actor: ActorHospital,
    input: { idReceta: string } & DispensarRecetaBody,
  ): Promise<DispensacionResultado>;
}

export type DispensacionResultado = {
  id: string;
  cantidadDisponible: number;
  unidadesPendientes: number | null;
  /** `true` si la dispensación agotó las unidades y la receta quedó consumida. */
  consumida: boolean;
};

/**
 * El hospital sale siempre de `actor.idHospitalActivo`, que es el valor que el
 * middleware ya verifico contra las asignaciones del actor. Usar el `hospitalId`
 * del body o del query dejaria una ventana: el middleware valida uno y el
 * servicio usaria el otro. Mismo criterio que en `turno`.
 */
function hospitalDelActor(actor: ActorHospital): string {
  if (!actor.idHospitalActivo) {
    throw new AppError(
      403,
      'HOSPITAL_SIN_ASIGNAR',
      'No tenés un hospital seleccionado.',
    );
  }
  return actor.idHospitalActivo;
}

/**
 * El lote tiene que ser del hospital sobre el que el actor esta operando. Sin
 * esto un profesional de un hospital podria dispensar stock de otro.
 */
function exigirHospital(actor: ActorHospital, idHospital: string): void {
  if (actor.idHospitalActivo && actor.idHospitalActivo !== idHospital) {
    throw new AppError(
      403,
      'HOSPITAL_NO_PERMITIDO',
      'El registro no pertenece al hospital seleccionado.',
    );
  }
}

/**
 * Traduce los errores de FK de `estado_lote`. Comparte el caso de `lote` y
 * `receta` porque los dos inserts de estado son analogos.
 */
function traducirEstado(
  error: unknown,
  nombres: {
    lote: string;
    usuario: string;
    noEncontrado: [number, string, string];
  },
): AppError | undefined {
  if (isForeignKeyViolation(error, nombres.lote)) {
    return new AppError(
      nombres.noEncontrado[0],
      nombres.noEncontrado[1],
      nombres.noEncontrado[2],
    );
  }
  // `id_usuario` sale del actor: solo falla si se borro entre el login y el
  // insert.
  if (isForeignKeyViolation(error, nombres.usuario)) {
    return new AppError(
      401,
      'USUARIO_INVALIDO',
      'Tu usuario ya no está activo.',
    );
  }
  return undefined;
}

/**
 * Agrega a cada fila las acciones que el actor puede ejecutar. El servidor
 * vuelve a validar todo en los endpoints de escritura; esto es solo la pista
 * que usa la UI para mostrar u ocultar los botones.
 */
function conAcciones(
  actor: ActorHospital,
  resultado: { filas: RecetaListado[]; total: number; totalPacientes?: number },
): ListarRecetasResultado {
  return {
    ...resultado,
    filas: resultado.filas.map((receta) => {
      const esPropia =
        actor.idPersona !== null && receta.idPersona === actor.idPersona;
      return {
        ...receta,
        puedeEditar:
          esPropia &&
          receta.estado === 'disponible' &&
          receta.unidadesRetiradas === 0,
        puedeDarDeBaja: esPropia && receta.estado === 'disponible',
      };
    }),
  };
}

/** Traduce los errores de FK comunes a `receta` (alta individual o en lote). */
function traducirErrorReceta(error: unknown): never {
  if (isForeignKeyViolation(error, FK_RECETA_PACIENTE)) {
    throw new AppError(
      400,
      'PACIENTE_INVALIDO',
      'El paciente indicado no existe.',
    );
  }
  if (isForeignKeyViolation(error, FK_RECETA_MEDICO)) {
    throw new AppError(
      400,
      'MEDICO_INVALIDO',
      'La persona indicada no está registrada como médico.',
    );
  }
  if (isForeignKeyViolation(error, FK_RECETA_FARMACO)) {
    throw new AppError(
      400,
      'FARMACO_INVALIDO',
      'El fármaco indicado no existe.',
    );
  }
  if (isForeignKeyViolation(error, FK_RECETA_HOSPITAL)) {
    throw new AppError(
      400,
      'HOSPITAL_INVALIDO',
      'El hospital indicado no existe.',
    );
  }
  const estado = traducirEstado(error, {
    lote: FK_ESTADO_RECETA,
    usuario: FK_ESTADO_RECETA_USUARIO,
    noEncontrado: [404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.'],
  });
  if (estado) {
    throw estado;
  }
  throw error;
}

export function createLoteService({
  repository,
}: {
  repository: LoteRepository;
}): LoteService {
  return {
    async listar(actor, input) {
      return repository.listar({
        idHospital: hospitalDelActor(actor),
        ...(input.idFarmaco ? { idFarmaco: input.idFarmaco } : {}),
        ...(input.q ? { q: input.q } : {}),
        ...(input.orden ? { orden: input.orden } : {}),
        ...(input.direccion ? { direccion: input.direccion } : {}),
        limit: input.porPagina,
        offset: (input.pagina - 1) * input.porPagina,
      });
    },

    async listarStock(actor, input) {
      return repository.listarStock({
        idHospital: hospitalDelActor(actor),
        idFarmaco: input.idFarmaco,
      });
    },

    async listarRecetas(actor, input, permisos) {
      // Alcance de fila:
      // - `recetas.ver_todos`: recetas del hospital activo (o todos si no hay
      //   hospital activo, útil en dispensación cross-hospital). También puede
      //   ver por paciente sin acotar por hospital de origen.
      // - médico (`recetas.emitir`): solo las que emitió, con `idPaciente`
      //   opcional para filtrar dentro de su propio historial.
      // - paciente: solo las recetas de su ficha.
      const verTodos = permisos.includes('recetas.ver_todos');
      const esMedico = permisos.includes('recetas.emitir');

      if (!verTodos && !actor.idPersona) {
        throw new AppError(
          403,
          esMedico ? 'MEDICO_SIN_FICHA' : 'PACIENTE_SIN_FICHA',
          esMedico
            ? 'Tu usuario no está asociado a un médico.'
            : 'Tu usuario no está asociado a un paciente.',
        );
      }

      const idPaciente = verTodos
        ? input.idPaciente
        : esMedico
          ? input.idPaciente
          : actor.idPersona!;
      const idPersona =
        !verTodos && esMedico ? (actor.idPersona ?? undefined) : undefined;

      // Dispensación cross-hospital: con permiso amplio y paciente explícito,
      // se permite consultar recetas sin acotar por hospital de origen.
      const idHospital =
        verTodos && input.idPaciente && !input.hospitalId
          ? undefined
          : (input.hospitalId ?? actor.idHospitalActivo ?? undefined);
      if (!verTodos && !idHospital) {
        throw new AppError(
          403,
          'HOSPITAL_SIN_ASIGNAR',
          'No tenés un hospital seleccionado.',
        );
      }

      const resultado = await repository.listarRecetas({
        ...(idHospital ? { idHospital } : {}),
        idFarmaco: input.idFarmaco,
        idPaciente,
        idPersona,
        ...(input.q ? { q: input.q } : {}),
        estado: input.estado,
        soloVigentes: input.soloVigentes,
        orden: input.orden,
        direccion: input.direccion,
        limit: input.porPagina,
        offset: (input.pagina - 1) * input.porPagina,
        paginarPorPaciente: input.paginarPorPaciente,
      });

      return conAcciones(actor, resultado);
    },

    async obtenerAlertasReceta(actor, input) {
      // El middleware ya validó el hospital del query; este acceso deja
      // explícito que la operación siempre corre dentro de un hospital activo.
      hospitalDelActor(actor);

      return repository.obtenerAlertasReceta({
        idPaciente: input.idPaciente,
        idFarmaco: input.idFarmaco,
        fechaHoy: hoyGmt3(),
      });
    },

    async listarMisRecetas(actor, input) {
      if (!actor.idPersona) {
        throw new AppError(
          403,
          'PACIENTE_SIN_FICHA',
          'Tu usuario no está asociado a un paciente.',
        );
      }

      // Sin `idHospital`: el paciente ve sus recetas de todos los hospitales.
      const resultado = await repository.listarRecetas({
        idPaciente: actor.idPersona,
        estado: input.estado,
        orden: input.orden,
        direccion: input.direccion,
        limit: input.porPagina,
        offset: (input.pagina - 1) * input.porPagina,
      });

      return conAcciones(actor, resultado);
    },

    async listarMisEmisiones(actor, input, permisos) {
      const verTodos = permisos.includes('recetas.ver_todos');
      if (input.idPersona && !verTodos) {
        throw new AppError(
          403,
          'EMISIONES_SIN_ALCANCE',
          'No podés consultar las emisiones de otro médico.',
        );
      }

      const idPersona = input.idPersona ?? actor.idPersona;
      if (!idPersona) {
        throw new AppError(
          403,
          'MEDICO_SIN_FICHA',
          'Tu usuario no está asociado a un médico.',
        );
      }

      // Sin hospital por defecto: se ven las recetas en cualquier hospital.
      // El query `hospitalId` es solo un filtro opcional.
      const resultado = await repository.listarRecetas({
        idPersona,
        ...(input.hospitalId ? { idHospital: input.hospitalId } : {}),
        ...(input.q ? { q: input.q } : {}),
        estado: input.estado,
        soloVigentes: input.soloVigentes,
        orden: input.orden,
        direccion: input.direccion,
        limit: input.porPagina,
        offset: (input.pagina - 1) * input.porPagina,
      });

      return conAcciones(actor, resultado);
    },

    async crear(actor, input) {
      const datos = {
        idHospital: hospitalDelActor(actor),
        codigoLote: input.codigoLote,
        idFarmaco: input.idFarmaco,
        fechaFabricacion: aFechaFabricacion(input.fechaFabricacion),
        fechaVencimiento: new Date(`${input.fechaVencimiento}T00:00:00`),
        cantidad: input.cantidad,
      };

      try {
        return await repository.crear(datos);
      } catch (error) {
        if (isUniqueViolation(error, UNIQUE_CODIGO_LOTE)) {
          throw new AppError(
            409,
            'CODIGO_LOTE_DUPLICADO',
            'Ya existe un lote con ese código en este hospital.',
          );
        }
        if (isForeignKeyViolation(error, FK_LOTE_FARMACO)) {
          throw new AppError(
            400,
            'FARMACO_INVALIDO',
            'El fármaco indicado no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_LOTE_HOSPITAL)) {
          throw new AppError(
            400,
            'HOSPITAL_INVALIDO',
            'El hospital indicado no existe.',
          );
        }
        const estado = traducirEstado(error, {
          lote: FK_ESTADO_LOTE,
          usuario: FK_ESTADO_LOTE_USUARIO,
          noEncontrado: [404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.'],
        });
        if (estado) {
          throw estado;
        }
        // El guard del `UPDATE` de `descontar` ya evita pasar de cero, asi que
        // este check solo salta si alguien escribe `lote` por otra via.
        if (isCheckViolation(error, CHECK_CANTIDAD_LOTE)) {
          throw new AppError(
            400,
            'CANTIDAD_INCOHERENTE',
            'La cantidad disponible no puede ser negativa ni superar la total.',
          );
        }
        throw error;
      }
    },

    async actualizar(actor, input) {
      const loteActual = await repository.buscarPorId(input.idLote);
      if (!loteActual) {
        throw new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.');
      }
      exigirHospital(actor, loteActual.idHospital);

      const retirado = loteActual.cantidad - loteActual.cantidadDisponible;
      if (input.cantidad < retirado) {
        throw new AppError(
          400,
          'CANTIDAD_INVALIDA',
          `La cantidad no puede ser menor a ${retirado}, que ya fue retirada.`,
        );
      }

      try {
        const actualizado = await repository.actualizar({
          idLote: input.idLote,
          codigoLote: input.codigoLote,
          fechaFabricacion: aFechaFabricacion(input.fechaFabricacion),
          fechaVencimiento: new Date(`${input.fechaVencimiento}T00:00:00`),
          cantidad: input.cantidad,
        });
        if (!actualizado) {
          // Puede no existir o no cumplir el guard de cantidad retirada.
          const actual = await repository.buscarPorId(input.idLote);
          if (!actual) {
            throw new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.');
          }
          throw new AppError(
            400,
            'CANTIDAD_INVALIDA',
            'La cantidad no puede ser menor a la ya retirada del lote.',
          );
        }
        return actualizado;
      } catch (error) {
        if (error instanceof AppError) throw error;
        if (isUniqueViolation(error, UNIQUE_CODIGO_LOTE)) {
          throw new AppError(
            409,
            'CODIGO_LOTE_DUPLICADO',
            'Ya existe un lote con ese código en este hospital.',
          );
        }
        if (isCheckViolation(error, CHECK_CANTIDAD_LOTE)) {
          throw new AppError(
            400,
            'CANTIDAD_INCOHERENTE',
            'La cantidad disponible no puede ser negativa ni superar la total.',
          );
        }
        throw error;
      }
    },

    async registrarEstadoLote(actor, input) {
      const lote = await repository.buscarPorId(input.idLote);
      if (!lote) {
        throw new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.');
      }
      exigirHospital(actor, lote.idHospital);

      if (!lote.estado) {
        throw new AppError(
          409,
          'LOTE_SIN_ESTADO',
          'El lote no tiene un estado vigente.',
        );
      }

      if (!TRANSICIONES_LOTE[lote.estado].includes(input.estado)) {
        throw new AppError(
          409,
          'TRANSICION_INVALIDA',
          `No se puede pasar de "${lote.estado}" a "${input.estado}".`,
        );
      }

      try {
        return await repository.registrarEstadoLote({
          idLote: input.idLote,
          idUsuario: actor.usuarioId,
          estado: input.estado,
        });
      } catch (error) {
        const errorTraducido = traducirEstado(error, {
          lote: FK_ESTADO_LOTE,
          usuario: FK_ESTADO_LOTE_USUARIO,
          noEncontrado: [404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.'],
        });
        if (errorTraducido) {
          throw errorTraducido;
        }
        throw error;
      }
    },

    async obtenerEstadoLoteActual(actor, idLote) {
      const lote = await repository.buscarPorId(idLote);
      if (!lote) {
        throw new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.');
      }
      exigirHospital(actor, lote.idHospital);

      const actual = await repository.obtenerEstadoLoteActual(idLote);
      if (!actual) {
        throw new AppError(
          404,
          'LOTE_NO_ENCONTRADO',
          'El lote no existe o no tiene estados.',
        );
      }

      return actual;
    },

    async crearReceta(actor, input) {
      // El médico sale del actor: el body no puede firmar a nombre de otro.
      if (!actor.idPersona || input.idPersona !== actor.idPersona) {
        throw new AppError(
          403,
          'MEDICO_NO_COINCIDE',
          'No podés emitir recetas a nombre de otro médico.',
        );
      }

      const datos = {
        idHospital: hospitalDelActor(actor),
        idPaciente: input.idPaciente,
        idPersona: actor.idPersona,
        idFarmaco: input.idFarmaco,
        unidades: input.unidades ?? null,
        dosis: input.dosis ?? null,
        descripcion: input.descripcion ?? null,
        fechaVencimiento: input.fechaVencimiento ?? null,
      };

      try {
        return await repository.crearReceta(datos);
      } catch (error) {
        traducirErrorReceta(error);
      }
    },

    async crearRecetas(actor, input) {
      if (!actor.idPersona) {
        throw new AppError(
          403,
          'MEDICO_SIN_FICHA',
          'Tu usuario no está asociado a un médico.',
        );
      }

      try {
        return await repository.crearRecetas({
          idHospital: hospitalDelActor(actor),
          idPaciente: input.idPaciente,
          idPersona: actor.idPersona,
          recetas: input.recetas.map((receta) => ({
            idFarmaco: receta.idFarmaco,
            unidades: receta.unidades ?? null,
            dosis: receta.dosis ?? null,
            descripcion: receta.descripcion ?? null,
            fechaVencimiento: receta.fechaVencimiento ?? null,
          })),
        });
      } catch (error) {
        traducirErrorReceta(error);
      }
    },

    async actualizarReceta(actor, input) {
      const receta = await repository.obtenerReceta(input.idReceta);
      if (!receta) {
        throw new AppError(404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.');
      }
      // A diferencia de la dispensación, la edición no mueve stock: el médico
      // dueño puede corregir sus recetas aunque la vista activa sea otro
      // hospital. Igual se exige un hospital activo (ya validado por el
      // middleware contra el `hospitalId` del body); el hospital emisor de la
      // receta no se modifica.
      hospitalDelActor(actor);

      if (!actor.idPersona || receta.idPersona !== actor.idPersona) {
        throw new AppError(
          403,
          'RECETA_NO_PROPIA',
          'Solo el médico que emitió la receta puede modificarla.',
        );
      }

      if (receta.estado !== 'disponible') {
        throw new AppError(
          409,
          'RECETA_NO_EDITABLE',
          'Solo se pueden modificar recetas disponibles.',
        );
      }

      if (receta.unidadesRetiradas > 0) {
        throw new AppError(
          409,
          'RECETA_CON_RETIROS',
          'La receta ya tiene retiros y no se puede modificar.',
        );
      }

      try {
        const actualizada = await repository.actualizarReceta({
          idReceta: input.idReceta,
          idFarmaco: input.idFarmaco,
          unidades: input.unidades ?? null,
          dosis: input.dosis ?? null,
          descripcion: input.descripcion ?? null,
          fechaVencimiento: input.fechaVencimiento ?? null,
        });

        if (!actualizada) {
          throw new AppError(
            404,
            'RECETA_NO_ENCONTRADA',
            'La receta no existe.',
          );
        }

        return actualizada;
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        if (isForeignKeyViolation(error, FK_RECETA_FARMACO)) {
          throw new AppError(
            400,
            'FARMACO_INVALIDO',
            'El fármaco indicado no existe.',
          );
        }
        throw error;
      }
    },

    async darDeBajaReceta(actor, idReceta) {
      const receta = await repository.obtenerReceta(idReceta);
      if (!receta) {
        throw new AppError(404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.');
      }
      exigirHospital(actor, receta.idHospital);

      if (!actor.idPersona || receta.idPersona !== actor.idPersona) {
        throw new AppError(
          403,
          'RECETA_NO_PROPIA',
          'Solo el médico que emitió la receta puede darla de baja.',
        );
      }

      // Vencidas y consumidas ya no se pueden usar; no necesitan una baja.
      if (receta.estado !== 'disponible') {
        throw new AppError(
          409,
          'RECETA_YA_INUTILIZABLE',
          'La receta ya está vencida o consumida; no hace falta darla de baja.',
        );
      }

      const baja = await repository.darDeBajaReceta(idReceta);
      if (!baja) {
        throw new AppError(404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.');
      }
    },

    async obtenerRecetaDetalle(actor, idReceta, permisos) {
      const detalle = await repository.obtenerRecetaDetalle(idReceta);
      if (!detalle) {
        throw new AppError(404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.');
      }

      // Alcance de fila, igual que `listarRecetas`: `recetas.ver_todos` ve
      // cualquiera del hospital; con solo `recetas.ver` la receta tiene que
      // ser la del propio paciente o la del médico que la emitió.
      const verTodos = permisos.includes('recetas.ver_todos');
      const esPaciente =
        actor.idPersona !== null && detalle.idPaciente === actor.idPersona;
      const esMedico =
        actor.idPersona !== null && detalle.idPersona === actor.idPersona;

      // El hospital solo acota a staff (`ver_todos`). Quien abre una receta
      // propia —paciente o prescriptor— la ve desde cualquier hospital, igual
      // que en `/recetas/mias` y `/recetas/emitidas`, aunque la vista activa
      // tenga un rol con `ver_todos` de otro hospital. Si no, imprimir fallaría
      // cuando el contexto activo no es el que emitió la receta.
      if (esPaciente || esMedico) {
        return detalle;
      }
      if (!verTodos) {
        throw new AppError(
          403,
          'RECETA_NO_PERMITIDA',
          'No podés ver esta receta.',
        );
      }
      exigirHospital(actor, detalle.idHospital);

      return detalle;
    },

    async registrarEstadoReceta(actor, input) {
      const receta = await repository.obtenerReceta(input.idReceta);
      if (!receta) {
        throw new AppError(404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.');
      }
      exigirHospital(actor, receta.idHospital);

      if (!receta.estado) {
        throw new AppError(
          409,
          'RECETA_SIN_ESTADO',
          'La receta no tiene un estado vigente.',
        );
      }

      if (!TRANSICIONES_RECETA[receta.estado].includes(input.estado)) {
        throw new AppError(
          409,
          'TRANSICION_INVALIDA',
          `No se puede pasar de "${receta.estado}" a "${input.estado}".`,
        );
      }

      try {
        return await repository.registrarEstadoReceta({
          idReceta: input.idReceta,
          idUsuario: actor.usuarioId,
          estado: input.estado,
        });
      } catch (error) {
        const errorTraducido = traducirEstado(error, {
          lote: FK_ESTADO_RECETA,
          usuario: FK_ESTADO_RECETA_USUARIO,
          noEncontrado: [404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.'],
        });
        if (errorTraducido) {
          throw errorTraducido;
        }
        throw error;
      }
    },

    async dispensarReceta(actor, input) {
      hospitalDelActor(actor);
      const lote = await repository.buscarPorId(input.idLote);
      if (!lote) {
        throw new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.');
      }
      exigirHospital(actor, lote.idHospital);

      // Un lote vencido no se dispensa aunque conserve saldo. El listado de
      // stock ya lo oculta; este guard cubre un id enviado a mano.
      const vencimientoLote = lote.fechaVencimiento
        ? lote.fechaVencimiento.toISOString().slice(0, 10)
        : null;
      if (vencimientoLote && vencimientoLote < hoyGmt3()) {
        throw new AppError(
          409,
          'LOTE_VENCIDO',
          'El lote está vencido y no se puede dispensar.',
        );
      }

      // Valida existencia, vencimiento, estado y pendientes de la receta.
      // La receta puede dispensarse en cualquier hospital; el hospital de origen
      // se conserva en la receta para trazabilidad.
      const receta = await exigirRecetaUtilizable(
        repository,
        input.idReceta,
        actor.usuarioId,
      );

      // El lote tiene que ser del mismo fármaco que la receta: sin esto se
      // podria dispensar amoxicilina contra una receta de ibuprofeno.
      if (lote.idFarmaco !== receta.idFarmaco) {
        throw new AppError(
          409,
          'FARMACO_NO_COINCIDE',
          'El lote no corresponde al fármaco de la receta.',
        );
      }

      if (lote.estado !== 'disponible') {
        throw new AppError(
          409,
          'LOTE_NO_DISPONIBLE',
          `No se puede retirar de un lote en estado "${lote.estado ?? 'desconocido'}".`,
        );
      }

      // Fast-fail para el caso comun; el guard real es el `UPDATE` con stock y
      // el tope de unidades dentro de la transaccion.
      if (lote.cantidadDisponible < input.cantidad) {
        throw new AppError(
          409,
          'STOCK_INSUFICIENTE',
          'La cantidad solicitada supera el stock disponible.',
        );
      }

      if (
        receta.unidadesPendientes !== null &&
        input.cantidad > receta.unidadesPendientes
      ) {
        throw new AppError(
          409,
          'CANTIDAD_EXCEDE_RECETA',
          `La receta solo tiene ${receta.unidadesPendientes} unidades pendientes.`,
        );
      }

      const resultado = await repository.dispensarReceta({
        idLote: input.idLote,
        idReceta: input.idReceta,
        idUsuario: actor.usuarioId,
        cantidad: input.cantidad,
        fechaRetiro: hoyGmt3(),
        observacion: null,
      });

      if (!resultado.dispensado) {
        throw new AppError(
          409,
          resultado.motivo === 'excede'
            ? 'CANTIDAD_EXCEDE_RECETA'
            : 'STOCK_INSUFICIENTE',
          resultado.motivo === 'excede'
            ? 'La cantidad solicitada supera las unidades pendientes de la receta.'
            : 'La cantidad solicitada supera el stock disponible.',
        );
      }

      return {
        id: resultado.id,
        cantidadDisponible: resultado.cantidadDisponible,
        unidadesPendientes: resultado.unidadesPendientes,
        consumida: resultado.consumida,
      };
    },
  };
}

/**
 * Valida que una receta pueda dispensarse. No exige que pertenezca al hospital
 * activo: las recetas de un paciente son válidas en cualquier hospital, y el
 * hospital de origen queda en la receta para trazabilidad. El control de alcance
 * dispensable está en los lotes (deben ser del hospital activo del farmacéutico).
 *
 * Si la fecha de vencimiento ya pasó se marca la receta como `vencida` (cuando
 * todavía estaba `disponible`) y se rechaza el retiro.
 *
 * Devuelve la receta leída para que el llamador no la vuelva a consultar.
 */
async function exigirRecetaUtilizable(
  repository: LoteRepository,
  idReceta: string,
  idUsuario: string,
): Promise<RecetaListado> {
  const receta = await repository.obtenerReceta(idReceta);

  if (!receta) {
    throw new AppError(
      404,
      'RECETA_NO_ENCONTRADA',
      'La receta indicada no existe.',
    );
  }

  if (receta.fechaVencimiento && receta.fechaVencimiento < hoyGmt3()) {
    // Solo se registra la transicion si el estado vigente la permite: una
    // receta ya `vencida` o `consumida` no admite otro estado.
    if (receta.estado === 'disponible') {
      await repository.registrarEstadoReceta({
        idReceta,
        idUsuario,
        estado: 'vencida',
      });
    }
    throw new AppError(
      409,
      'RECETA_VENCIDA',
      'La receta está vencida y no se puede dispensar.',
    );
  }

  if (receta.estado !== 'disponible') {
    throw new AppError(
      409,
      'RECETA_NO_DISPONIBLE',
      `No se puede usar una receta en estado "${receta.estado ?? 'desconocido'}".`,
    );
  }

  if (receta.unidadesPendientes === 0) {
    throw new AppError(
      409,
      'RECETA_SIN_RETIROS',
      'La receta ya no tiene unidades pendientes.',
    );
  }

  return receta;
}
