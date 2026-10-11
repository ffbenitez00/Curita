import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import { isCheckViolation, isForeignKeyViolation } from '../../lib/pg-error.js';
import type {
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
  CrearLoteBody,
  CrearRecetaBody,
  DispensarRecetaBody,
  ListarLotesQuery,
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

export type ListarLotesResultado = { filas: LoteListado[]; total: number };
export type ListarRecetasResultado = { filas: RecetaListado[]; total: number };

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
  crear(actor: ActorHospital, input: CrearLoteBody): Promise<{ id: string }>;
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
  /**
   * Detalle para imprimir de una receta puntual. Alcance: mismo que
   * `listarRecetas` — `recetas.ver_todos` ve cualquiera del hospital (validado
   * con `exigirHospital`); con solo `recetas.ver` la receta tiene que ser del
   * propio paciente.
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

export function createLoteService({
  repository,
}: {
  repository: LoteRepository;
}): LoteService {
  return {
    async listar(actor, input) {
      return repository.listar({
        idHospital: hospitalDelActor(actor),
        idFarmaco: input.idFarmaco,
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
      // Alcance de fila: `recetas.ver_todos` da el ambito amplio (todas las
      // recetas del hospital, y el `idPaciente` del query si viene). Con solo
      // `recetas.ver` la lectura es propia del actor: se descarta el
      // `idPaciente` del query en vez de rechazarlo, para no filtrar que el
      // filtro existe.
      const verTodos = permisos.includes('recetas.ver_todos');
      const idPaciente = verTodos
        ? input.idPaciente
        : (actor.idPersona ?? undefined);

      if (!verTodos && !idPaciente) {
        throw new AppError(
          403,
          'PACIENTE_SIN_FICHA',
          'Tu usuario no está asociado a un paciente.',
        );
      }

      return repository.listarRecetas({
        idHospital: hospitalDelActor(actor),
        idFarmaco: input.idFarmaco,
        idPaciente,
        estado: input.estado,
        limit: input.porPagina,
        offset: (input.pagina - 1) * input.porPagina,
      });
    },

    async crear(actor, input) {
      const datos = {
        idHospital: hospitalDelActor(actor),
        idFarmaco: input.idFarmaco,
        fechaFabricacion: input.fechaFabricacion ?? null,
        fechaVencimiento: input.fechaVencimiento ?? null,
        cantidad: input.cantidad,
      };

      try {
        return await repository.crear(datos);
      } catch (error) {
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
      const datos = {
        idHospital: hospitalDelActor(actor),
        idPaciente: input.idPaciente,
        idPersona: input.idPersona,
        idFarmaco: input.idFarmaco,
        unidades: input.unidades ?? null,
        dosis: input.dosis ?? null,
        descripcion: input.descripcion ?? null,
        fechaVencimiento: input.fechaVencimiento ?? null,
      };

      try {
        return await repository.crearReceta(datos);
      } catch (error) {
        if (isForeignKeyViolation(error, FK_RECETA_PACIENTE)) {
          throw new AppError(
            400,
            'PACIENTE_INVALIDO',
            'El paciente indicado no existe.',
          );
        }
        // `receta.id_persona` referencia `medico.id_persona`: una receta la
        // firma un médico, no cualquier persona.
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
    },

    async obtenerRecetaDetalle(actor, idReceta, permisos) {
      const detalle = await repository.obtenerRecetaDetalle(idReceta);
      if (!detalle) {
        throw new AppError(404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.');
      }
      exigirHospital(actor, detalle.idHospital);

      // Alcance de fila, igual que `listarRecetas`: `recetas.ver_todos` ve
      // cualquiera del hospital; con solo `recetas.ver` la receta tiene que
      // ser la del propio paciente.
      const verTodos = permisos.includes('recetas.ver_todos');
      const esPropia =
        actor.idPersona !== null && detalle.idPaciente === actor.idPersona;
      if (!verTodos && !esPropia) {
        throw new AppError(
          403,
          'RECETA_NO_PERMITIDA',
          'No podés ver la receta de otro paciente.',
        );
      }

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
      const idHospital = hospitalDelActor(actor);

      const lote = await repository.buscarPorId(input.idLote);
      if (!lote) {
        throw new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.');
      }
      exigirHospital(actor, lote.idHospital);

      // Valida existencia, hospital, vencimiento, estado y pendientes de la
      // receta, y devuelve la fila para no releerla.
      const receta = await exigirRecetaUtilizable(
        repository,
        input.idReceta,
        idHospital,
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
        fechaRetiro: fechaDeHoy(),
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
 * Una receta consumida no puede volver a justificar un retiro, y una receta de
 * otro hospital no puede dispensarse en este: la base no acota nada de eso
 * porque `retiro` no tiene `id_hospital`.
 *
 * Si la fecha de vencimiento ya paso se marca la receta como `vencida` (cuando
 * todavia estaba `disponible`) y se rechaza el retiro: el estado puede venir
 * desactualizado porque nadie lo cambia solo con que pase la fecha.
 *
 * Devuelve la receta leida para que el llamador no la vuelva a consultar.
 */
async function exigirRecetaUtilizable(
  repository: LoteRepository,
  idReceta: string,
  idHospital: string,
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

  if (receta.idHospital !== idHospital) {
    throw new AppError(
      409,
      'RECETA_NO_COINCIDE',
      'La receta pertenece a otro hospital.',
    );
  }

  if (receta.fechaVencimiento && receta.fechaVencimiento < fechaDeHoy()) {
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

/**
 * Fecha de calendario del servidor en `AAAA-MM-DD`, para comparar contra las
 * fechas `date` que devuelve Postgres (llegan como string).
 */
function fechaDeHoy(): string {
  return new Date().toISOString().slice(0, 10);
}
