import { AppError } from '../../lib/http-error.js';
import {
  isCheckViolation,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type {
  CondicionListada,
  CrearFarmacoInput,
  ExcipienteListado,
  FarmacoDetalle,
  FarmacoListado,
  FarmacoRepository,
  PrincipioActivoListado,
} from './farmaco.repository.js';
import type {
  ActualizarExcipienteBody,
  ActualizarFarmacoBody,
  ActualizarPrincipioActivoBody,
  BuscarFarmacoQuery,
  CrearExcipienteBody,
  CrearFarmacoBody,
  CrearPrincipioActivoBody,
} from './farmaco.schemas.js';

// Nombres de constraints generados por drizzle en la migracion 0005.
const FK_PRINCIPIO_ACTIVO =
  'farmaco_pa_id_principio_activo_principio_activo_id_fk';
const FK_EXCIPIENTE = 'farmaco_ex_id_excipiente_excipiente_id_fk';
const FK_CONDICION = 'contraindicado_en_id_condicion_condicion_id_fk';
const FK_FARMACO_RELACIONADO =
  'contraindicado_con_id_farmaco_relacionado_farmaco_id_fk';
const CHECK_CONTRAINDICADO_CON = 'contraindicado_con_distintos_check';
const IDX_FARMACO_PA = 'farmaco_pa_asignacion_activa_idx';
const IDX_FARMACO_EX = 'farmaco_ex_asignacion_activa_idx';
const IDX_CONTRAINDICADO_EN = 'contraindicado_en_asignacion_activa_idx';
const IDX_CONTRAINDICADO_CON = 'contraindicado_con_asignacion_activa_idx';
const IDX_FARMACO_GTIN = 'farmaco_gtin_uidx';

const MENSAJE_FARMACO = 'El fármaco no existe.';

export type ListarFarmacosResultado = {
  filas: FarmacoListado[];
  total: number;
};

export interface FarmacoService {
  obtener(idFarmaco: string): Promise<FarmacoDetalle>;
  buscar(input: BuscarFarmacoQuery): Promise<ListarFarmacosResultado>;
  listarCondiciones(): Promise<CondicionListada[]>;
  listarPrincipiosActivos(): Promise<PrincipioActivoListado[]>;
  listarExcipientes(): Promise<ExcipienteListado[]>;
  crear(input: CrearFarmacoBody): Promise<{ id: string }>;
  actualizar(
    idFarmaco: string,
    input: ActualizarFarmacoBody,
  ): Promise<{ id: string }>;
  darDeBaja(idFarmaco: string): Promise<void>;
  crearPrincipioActivo(
    input: CrearPrincipioActivoBody,
  ): Promise<{ id: string }>;
  actualizarPrincipioActivo(
    id: string,
    input: ActualizarPrincipioActivoBody,
  ): Promise<void>;
  darDeBajaPrincipioActivo(id: string): Promise<void>;
  crearExcipiente(input: CrearExcipienteBody): Promise<{ id: string }>;
  actualizarExcipiente(
    id: string,
    input: ActualizarExcipienteBody,
  ): Promise<void>;
  darDeBajaExcipiente(id: string): Promise<void>;
}

/**
 * Mapea el body al input del repositorio. `undefined` (campo opcional no
 * enviado) y `null` (vacio explicito) colapsan a `null`: la columna es nullable.
 */
function aDatosFarmaco(input: CrearFarmacoBody): CrearFarmacoInput {
  return {
    nombreComercial: input.nombreComercial,
    gtin: input.gtin,
    descripcion: input.descripcion ?? null,
    presentacion: input.presentacion ?? null,
    cantidad: input.cantidad ?? null,
    unidad: input.unidad ?? null,
    laboratorio: input.laboratorio ?? null,
    principiosActivos: input.principiosActivos.map((componente) => ({
      idPrincipioActivo: componente.idPrincipioActivo,
      cantidad: componente.cantidad ?? null,
      unidad: componente.unidad ?? null,
    })),
    excipientes: input.excipientes.map((componente) => ({
      idExcipiente: componente.idExcipiente,
      cantidad: componente.cantidad ?? null,
      unidad: componente.unidad ?? null,
      funcion: componente.funcion ?? null,
    })),
    contraindicadoEn: input.contraindicadoEn,
    contraindicadoCon: input.contraindicadoCon,
  };
}

function farmacoNoEncontrado(): AppError {
  return new AppError(404, 'FARMACO_NO_ENCONTRADO', MENSAJE_FARMACO);
}

function mensajeCatalogo(recurso: 'principio activo' | 'excipiente'): AppError {
  return new AppError(
    404,
    recurso === 'principio activo'
      ? 'PRINCIPIO_ACTIVO_NO_ENCONTRADO'
      : 'EXCIPIENTE_NO_ENCONTRADO',
    `El ${recurso} no existe.`,
  );
}

/**
 * Traduce los errores de integridad de un alta/edicion de farmaco. Si el error
 * no es uno conocido lo devuelve tal cual para que suba al error handler.
 */
function traducirErroresFarmaco(error: unknown): unknown {
  if (isForeignKeyViolation(error, FK_PRINCIPIO_ACTIVO)) {
    return new AppError(
      400,
      'PRINCIPIO_ACTIVO_INVALIDO',
      'Algún principio activo indicado no existe.',
    );
  }
  if (isForeignKeyViolation(error, FK_EXCIPIENTE)) {
    return new AppError(
      400,
      'EXCIPIENTE_INVALIDO',
      'Algún excipiente indicado no existe.',
    );
  }
  if (isForeignKeyViolation(error, FK_CONDICION)) {
    return new AppError(
      400,
      'CONDICION_INVALIDA',
      'Alguna de las condiciones indicadas no existe.',
    );
  }
  if (isForeignKeyViolation(error, FK_FARMACO_RELACIONADO)) {
    return new AppError(
      400,
      'FARMACO_RELACIONADO_INVALIDO',
      'Algún fármaco contraindicado no existe.',
    );
  }
  // Hoy es inalcanzable en el alta: `id_farmaco` lo genera la base, asi que
  // nunca puede coincidir con el `id_farmaco_relacionado` que manda el cliente.
  // Se traduce igual para que el dia que `farmaco` acepte un id del cliente no
  // aparezca un 500.
  if (isCheckViolation(error, CHECK_CONTRAINDICADO_CON)) {
    return new AppError(
      400,
      'AUTOCONTRAINDICACION',
      'Un fármaco no puede ser contraindicado consigo mismo.',
    );
  }
  if (isUniqueViolation(error, IDX_FARMACO_GTIN)) {
    return new AppError(
      400,
      'GTIN_DUPLICADO',
      'Ya existe un fármaco con ese GTIN.',
      [{ field: 'gtin', message: 'Ya existe un fármaco con ese GTIN.' }],
    );
  }
  // Repetir el mismo principio activo, excipiente, condicion o farmaco dentro
  // del mismo request choca con el indice parcial de asignaciones activas.
  if (
    isUniqueViolation(error, IDX_FARMACO_PA) ||
    isUniqueViolation(error, IDX_FARMACO_EX) ||
    isUniqueViolation(error, IDX_CONTRAINDICADO_EN) ||
    isUniqueViolation(error, IDX_CONTRAINDICADO_CON)
  ) {
    return new AppError(
      400,
      'ASIGNACION_DUPLICADA',
      'Hay un elemento repetido en la composición o las contraindicaciones.',
    );
  }
  return error;
}

export function createFarmacoService({
  repository,
}: {
  repository: FarmacoRepository;
}): FarmacoService {
  return {
    async obtener(idFarmaco) {
      const farmaco = await repository.buscarPorId(idFarmaco);

      if (!farmaco) {
        throw farmacoNoEncontrado();
      }

      return farmaco;
    },

    async buscar(input) {
      const offset = (input.pagina - 1) * input.porPagina;

      // Sin orden explícito se conserva la firma histórica de tres argumentos.
      if (!input.orden && !input.direccion) {
        return repository.buscarPorTexto(input.search, input.porPagina, offset);
      }

      return repository.buscarPorTexto(input.search, input.porPagina, offset, {
        orden: input.orden,
        direccion: input.direccion,
      });
    },

    async listarCondiciones() {
      return repository.listarCondiciones();
    },

    async listarPrincipiosActivos() {
      return repository.listarPrincipiosActivos();
    },

    async listarExcipientes() {
      return repository.listarExcipientes();
    },

    async crear(input) {
      try {
        return await repository.crear(aDatosFarmaco(input));
      } catch (error) {
        throw traducirErroresFarmaco(error);
      }
    },

    async actualizar(idFarmaco, input) {
      try {
        const actualizado = await repository.actualizar(
          idFarmaco,
          aDatosFarmaco(input),
        );
        if (!actualizado) {
          throw farmacoNoEncontrado();
        }
        return { id: idFarmaco };
      } catch (error) {
        throw traducirErroresFarmaco(error);
      }
    },

    async darDeBaja(idFarmaco) {
      const dadaDeBaja = await repository.darDeBaja(idFarmaco);
      if (!dadaDeBaja) {
        throw farmacoNoEncontrado();
      }
    },

    async crearPrincipioActivo(input) {
      return repository.crearPrincipioActivo(input.nombre);
    },

    async actualizarPrincipioActivo(id, input) {
      const actualizado = await repository.actualizarPrincipioActivo(
        id,
        input.nombre,
      );
      if (!actualizado) {
        throw mensajeCatalogo('principio activo');
      }
    },

    async darDeBajaPrincipioActivo(id) {
      const dadaDeBaja = await repository.darDeBajaPrincipioActivo(id);
      if (!dadaDeBaja) {
        throw mensajeCatalogo('principio activo');
      }
    },

    async crearExcipiente(input) {
      return repository.crearExcipiente(input.nombre);
    },

    async actualizarExcipiente(id, input) {
      const actualizado = await repository.actualizarExcipiente(
        id,
        input.nombre,
      );
      if (!actualizado) {
        throw mensajeCatalogo('excipiente');
      }
    },

    async darDeBajaExcipiente(id) {
      const dadaDeBaja = await repository.darDeBajaExcipiente(id);
      if (!dadaDeBaja) {
        throw mensajeCatalogo('excipiente');
      }
    },
  };
}
