import { and, asc, count, eq, ilike, isNull, or } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  condicion,
  contraindicadoCon,
  contraindicadoEn,
  excipiente,
  farmaco,
  farmacoEX,
  farmacoPA,
  principioActivo,
} from '../../db/schema/index.js';

export type FarmacoListado = {
  id: string;
  nombreComercial: string;
  descripcion: string | null;
  presentacion: string | null;
  cantidad: number | null;
  unidad: string | null;
  laboratorio: string | null;
  fechaAlta: Date;
};

/** Principio activo o excipiente del farmaco, con su cantidad en la composicion. */
export type ComponenteComposicion = {
  id: string;
  nombre: string;
  cantidad: number | null;
  unidad: string | null;
};

/** Los excipientes tienen ademas su funcion (vehiculo, conservante, ...). */
export type ExcipienteComposicion = ComponenteComposicion & {
  funcion: string | null;
};

export type ContraindicacionCondicion = {
  idCondicion: string;
  nombre: string;
};

export type ContraindicacionFarmaco = {
  idFarmaco: string;
  nombreComercial: string;
};

export type Contraindicaciones = {
  en: ContraindicacionCondicion[];
  con: ContraindicacionFarmaco[];
};

export type FarmacoDetalle = FarmacoListado & {
  principiosActivos: ComponenteComposicion[];
  excipientes: ExcipienteComposicion[];
  contraindicadoEn: ContraindicacionCondicion[];
  contraindicadoCon: ContraindicacionFarmaco[];
};

export type CondicionListada = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
};

/** Fila de los catalogos globales usados al dar de alta un farmaco. */
export type PrincipioActivoListado = { id: string; nombre: string };
export type ExcipienteListado = { id: string; nombre: string };

export type ComponenteFarmaco = {
  idPrincipioActivo: string;
  cantidad: number | null;
  unidad: string | null;
};

export type ExcipienteFarmaco = {
  idExcipiente: string;
  cantidad: number | null;
  unidad: string | null;
  funcion: string | null;
};

export type CrearFarmacoInput = {
  nombreComercial: string;
  descripcion: string | null;
  presentacion: string | null;
  cantidad: number | null;
  unidad: string | null;
  laboratorio: string | null;
  principiosActivos: ComponenteFarmaco[];
  excipientes: ExcipienteFarmaco[];
  contraindicadoEn: string[];
  contraindicadoCon: string[];
};

/**
 * Lo inyecta `farmaco.dependencies.ts` para que el repositorio no abra
 * conexiones por su cuenta. Mismo contrato que el de `profesional`, `estudio` y
 * `turno`.
 */
export type TransactionRunner = <T>(
  fn: (tx: Executor) => Promise<T>,
) => Promise<T>;

export interface FarmacoRepository {
  /**
   * Detalle completo del farmaco: composicion y contraindicaciones incluidas.
   * Un unico `buscarPorId` que devuelve solo la fila base dejaria
   * `listarContraindicaciones` sin consumidor y el GET por id sin el detalle que
   * lo justifica.
   */
  buscarPorId(idFarmaco: string): Promise<FarmacoDetalle | undefined>;
  buscarPorTexto(
    search: string,
    limite: number,
  ): Promise<{ filas: FarmacoListado[]; total: number }>;
  listarCondiciones(): Promise<CondicionListada[]>;
  listarPrincipiosActivos(): Promise<PrincipioActivoListado[]>;
  listarExcipientes(): Promise<ExcipienteListado[]>;
  listarContraindicaciones(idFarmaco: string): Promise<Contraindicaciones>;
  crear(input: CrearFarmacoInput): Promise<{ id: string }>;
}

/**
 * `%` y `_` son comodines de `LIKE`: sin escaparlos, un termino de busqueda
 * Buscaba de mas y el indice no sirve. La barra invertida es el caracter de
 * escape por defecto de Postgres.
 */
function escaparLike(termino: string): string {
  return termino.replace(/[\\%_]/g, (caracter) => `\\${caracter}`);
}

function columnasFarmaco() {
  return {
    id: farmaco.id,
    nombreComercial: farmaco.nombreComercial,
    descripcion: farmaco.descripcion,
    presentacion: farmaco.presentacion,
    cantidad: farmaco.cantidad,
    unidad: farmaco.unidad,
    laboratorio: farmaco.laboratorio,
    fechaAlta: farmaco.fechaAlta,
  };
}

export function createFarmacoRepository(
  executor: Executor,
  transaction: TransactionRunner,
): FarmacoRepository {
  return {
    async buscarPorId(idFarmaco) {
      const [base] = await executor
        .select(columnasFarmaco())
        .from(farmaco)
        .where(and(eq(farmaco.id, idFarmaco), isNull(farmaco.fechaBaja)))
        .limit(1);

      if (!base) {
        return undefined;
      }

      const [composicion, contraindicaciones] = await Promise.all([
        leerComposicion(executor, idFarmaco),
        leerContraindicaciones(executor, idFarmaco),
      ]);

      return {
        ...base,
        principiosActivos: composicion.principiosActivos,
        excipientes: composicion.excipientes,
        contraindicadoEn: contraindicaciones.en,
        contraindicadoCon: contraindicaciones.con,
      };
    },

    async buscarPorTexto(search, limite) {
      const patron = `%${escaparLike(search)}%`;
      const condiciones = and(
        isNull(farmaco.fechaBaja),
        or(
          ilike(farmaco.nombreComercial, patron),
          ilike(farmaco.descripcion, patron),
          ilike(farmaco.laboratorio, patron),
        ),
      )!;

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select(columnasFarmaco())
          .from(farmaco)
          .where(condiciones)
          // El nombre comercial ordena por igual que la relevancia y es estable:
          // la busqueda es por texto y no hay indice full-text todavia.
          .orderBy(asc(farmaco.nombreComercial))
          .limit(limite),
        executor.select({ total: count() }).from(farmaco).where(condiciones),
      ]);

      return { filas, total };
    },

    listarCondiciones() {
      return executor
        .select({
          id: condicion.id,
          nombre: condicion.nombre,
          tipo: condicion.tipo,
          descripcion: condicion.descripcion,
        })
        .from(condicion)
        .where(isNull(condicion.fechaBaja))
        .orderBy(asc(condicion.nombre));
    },

    listarPrincipiosActivos() {
      return executor
        .select({
          id: principioActivo.id,
          nombre: principioActivo.nombreGenerico,
        })
        .from(principioActivo)
        .where(isNull(principioActivo.fechaBaja))
        .orderBy(asc(principioActivo.nombreGenerico));
    },

    listarExcipientes() {
      return executor
        .select({ id: excipiente.id, nombre: excipiente.nombreGenerico })
        .from(excipiente)
        .where(isNull(excipiente.fechaBaja))
        .orderBy(asc(excipiente.nombreGenerico));
    },

    listarContraindicaciones(idFarmaco) {
      return leerContraindicaciones(executor, idFarmaco);
    },

    async crear(input) {
      // Las cinco tablas van en una transaccion: un farmaco sin sus principios
      // activos o con contraindicaciones a medias no es un farmaco valido, y
      // ademas un error de FK abortaria la transaccion dejandolo sin rollback.
      return transaction(async (tx) => {
        const [creado] = await tx
          .insert(farmaco)
          .values({
            nombreComercial: input.nombreComercial,
            descripcion: input.descripcion,
            presentacion: input.presentacion,
            cantidad: input.cantidad,
            unidad: input.unidad,
            laboratorio: input.laboratorio,
          })
          .returning({ id: farmaco.id });

        // `values([])` no es un insert valido, asi que cada tabla se escribe
        // solo si tiene algo. Un unico insert multi-fila por tabla en vez de uno
        // por elemento.
        if (input.principiosActivos.length > 0) {
          await tx.insert(farmacoPA).values(
            input.principiosActivos.map((componente) => ({
              idFarmaco: creado.id,
              idPrincipioActivo: componente.idPrincipioActivo,
              cantidad: componente.cantidad,
              unidad: componente.unidad,
            })),
          );
        }

        if (input.excipientes.length > 0) {
          await tx.insert(farmacoEX).values(
            input.excipientes.map((componente) => ({
              idFarmaco: creado.id,
              idExcipiente: componente.idExcipiente,
              cantidad: componente.cantidad,
              unidad: componente.unidad,
              funcion: componente.funcion,
            })),
          );
        }

        if (input.contraindicadoEn.length > 0) {
          await tx.insert(contraindicadoEn).values(
            input.contraindicadoEn.map((idCondicion) => ({
              idFarmaco: creado.id,
              idCondicion,
            })),
          );
        }

        if (input.contraindicadoCon.length > 0) {
          // La direccion siempre es "farmaco nuevo -> farmaco relacionado": el
          // `contraindicado_con` guarda la pareja en ese sentido, asi que
          // mandarlo al reves haria que `GET /farmacos/:id` no muestre la
          // relacion que el cliente declaro.
          await tx.insert(contraindicadoCon).values(
            input.contraindicadoCon.map((idFarmacoRelacionado) => ({
              idFarmaco: creado.id,
              idFarmacoRelacionado,
            })),
          );
        }

        return { id: creado.id };
      });
    },
  };
}

/** Principios activos y excipientes del farmaco, en dos consultas. */
async function leerComposicion(
  executor: Executor,
  idFarmaco: string,
): Promise<{
  principiosActivos: ComponenteComposicion[];
  excipientes: ExcipienteComposicion[];
}> {
  const [principiosActivos, excipientes] = await Promise.all([
    executor
      .select({
        id: principioActivo.id,
        nombre: principioActivo.nombreGenerico,
        cantidad: farmacoPA.cantidad,
        unidad: farmacoPA.unidad,
      })
      .from(farmacoPA)
      .innerJoin(
        principioActivo,
        eq(principioActivo.id, farmacoPA.idPrincipioActivo),
      )
      .where(
        and(eq(farmacoPA.idFarmaco, idFarmaco), isNull(farmacoPA.fechaBaja)),
      )
      .orderBy(asc(principioActivo.nombreGenerico)),

    executor
      .select({
        id: excipiente.id,
        nombre: excipiente.nombreGenerico,
        cantidad: farmacoEX.cantidad,
        unidad: farmacoEX.unidad,
        funcion: farmacoEX.funcion,
      })
      .from(farmacoEX)
      .innerJoin(excipiente, eq(excipiente.id, farmacoEX.idExcipiente))
      .where(
        and(eq(farmacoEX.idFarmaco, idFarmaco), isNull(farmacoEX.fechaBaja)),
      )
      .orderBy(asc(excipiente.nombreGenerico)),
  ]);

  return { principiosActivos, excipientes };
}

/**
 * Condiciones y farmacos contraindicados, en dos consultas. Cada lado de la
 * relacion tiene su propio par de filas, asi que un unico join las cruzaria.
 */
async function leerContraindicaciones(
  executor: Executor,
  idFarmaco: string,
): Promise<Contraindicaciones> {
  const [en, con] = await Promise.all([
    executor
      .select({
        idCondicion: condicion.id,
        nombre: condicion.nombre,
      })
      .from(contraindicadoEn)
      .innerJoin(condicion, eq(condicion.id, contraindicadoEn.idCondicion))
      .where(
        and(
          eq(contraindicadoEn.idFarmaco, idFarmaco),
          isNull(contraindicadoEn.fechaBaja),
        ),
      )
      .orderBy(asc(condicion.nombre)),

    executor
      .select({
        idFarmaco: farmaco.id,
        nombreComercial: farmaco.nombreComercial,
      })
      .from(contraindicadoCon)
      .innerJoin(
        farmaco,
        eq(farmaco.id, contraindicadoCon.idFarmacoRelacionado),
      )
      .where(
        and(
          eq(contraindicadoCon.idFarmaco, idFarmaco),
          isNull(contraindicadoCon.fechaBaja),
        ),
      )
      .orderBy(asc(farmaco.nombreComercial)),
  ]);

  return { en, con };
}
