import { and, asc, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  condicion,
  contraindicadoCon,
  contraindicadoEn,
  farmaco,
} from '../../db/schema/index.js';

export type ContraindicadoEnListado = {
  id: string;
  nombreComercial: string;
};

export type CondicionListada = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
  /** Farmacos en los que esta contraindicada (par farmaco x condicion). */
  contraindicadoEn: ContraindicadoEnListado[];
};

export type CrearCondicionInput = {
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
};

export type EditarCondicionInput = Partial<CrearCondicionInput>;

/**
 * Catalogo global de condiciones y sus contraindicaciones. Ningun metodo se
 * acota por hospital: `condicion` no tiene `id_hospital`.
 */
export interface CondicionRepository {
  listar(): Promise<CondicionListada[]>;
  /** Condicion activa (sin `fecha_baja`), para exigir 404 antes de escribir. */
  obtenerActiva(id: string): Promise<{ id: string } | undefined>;
  crear(input: CrearCondicionInput): Promise<{ id: string }>;
  /** `false` si la condicion no existe o ya esta dada de baja. */
  editar(id: string, campos: EditarCondicionInput): Promise<boolean>;
  /** Baja logica. `false` si la condicion no existe o ya esta dada de baja. */
  darDeBaja(id: string): Promise<boolean>;
  existeFarmaco(id: string): Promise<boolean>;
  agregarContraindicadoEn(input: {
    idCondicion: string;
    idFarmaco: string;
  }): Promise<{ id: string }>;
  /**
   * Baja logica del par. `idContraindicado` es el fármaco vinculado: la fila
   * activa es unica por (id_farmaco, id_condicion), asi que el par se
   * identifica sin exponer la PK de la fila (el listado devuelve el id del
   * fármaco y con ese mismo id se quita). `false` si el par no esta activo.
   */
  quitarContraindicadoEn(
    idCondicion: string,
    idContraindicado: string,
  ): Promise<boolean>;
  agregarContraindicadoCon(input: {
    idFarmaco: string;
    idFarmacoRelacionado: string;
  }): Promise<{ id: string }>;
  /** Baja logica del par. `false` si el par no esta activo. */
  quitarContraindicadoCon(
    idFarmaco: string,
    idRelacionado: string,
  ): Promise<boolean>;
}

export function createCondicionRepository(
  executor: Executor,
): CondicionRepository {
  return {
    async listar() {
      const condiciones = await executor
        .select({
          id: condicion.id,
          nombre: condicion.nombre,
          tipo: condicion.tipo,
          descripcion: condicion.descripcion,
        })
        .from(condicion)
        .where(isNull(condicion.fechaBaja))
        .orderBy(asc(condicion.nombre));

      // Los vinculos se resuelven en una segunda consulta y se anidan en
      // memoria: el catalogo es chico y evita un LEFT JOIN con filas repetidas.
      const vinculos = await executor
        .select({
          idCondicion: contraindicadoEn.idCondicion,
          id: farmaco.id,
          nombreComercial: farmaco.nombreComercial,
        })
        .from(contraindicadoEn)
        .innerJoin(farmaco, eq(farmaco.id, contraindicadoEn.idFarmaco))
        .where(isNull(contraindicadoEn.fechaBaja))
        .orderBy(asc(farmaco.nombreComercial));

      const porCondicion = new Map<string, ContraindicadoEnListado[]>();
      for (const vinculo of vinculos) {
        const lista = porCondicion.get(vinculo.idCondicion) ?? [];
        lista.push({
          id: vinculo.id,
          nombreComercial: vinculo.nombreComercial,
        });
        porCondicion.set(vinculo.idCondicion, lista);
      }

      return condiciones.map((fila) => ({
        ...fila,
        contraindicadoEn: porCondicion.get(fila.id) ?? [],
      }));
    },

    async obtenerActiva(id) {
      const fila = await executor
        .select({ id: condicion.id })
        .from(condicion)
        .where(and(eq(condicion.id, id), isNull(condicion.fechaBaja)))
        .limit(1);
      return fila[0];
    },

    async crear(input) {
      const fila = await executor
        .insert(condicion)
        .values(input)
        .returning({ id: condicion.id });
      return fila[0];
    },

    async editar(id, campos) {
      const filas = await executor
        .update(condicion)
        .set({ ...campos, fechaActualizacion: new Date() })
        .where(and(eq(condicion.id, id), isNull(condicion.fechaBaja)))
        .returning({ id: condicion.id });
      return filas.length > 0;
    },

    async darDeBaja(id) {
      const ahora = new Date();
      const filas = await executor
        .update(condicion)
        .set({ fechaBaja: ahora, fechaActualizacion: ahora })
        .where(and(eq(condicion.id, id), isNull(condicion.fechaBaja)))
        .returning({ id: condicion.id });
      return filas.length > 0;
    },

    async existeFarmaco(id) {
      const fila = await executor
        .select({ id: farmaco.id })
        .from(farmaco)
        .where(eq(farmaco.id, id))
        .limit(1);
      return fila[0] !== undefined;
    },

    async agregarContraindicadoEn(input) {
      const fila = await executor
        .insert(contraindicadoEn)
        .values(input)
        .returning({ id: contraindicadoEn.id });
      return fila[0];
    },

    async quitarContraindicadoEn(idCondicion, idContraindicado) {
      const ahora = new Date();
      const filas = await executor
        .update(contraindicadoEn)
        .set({ fechaBaja: ahora, fechaActualizacion: ahora })
        .where(
          and(
            eq(contraindicadoEn.idFarmaco, idContraindicado),
            eq(contraindicadoEn.idCondicion, idCondicion),
            isNull(contraindicadoEn.fechaBaja),
          ),
        )
        .returning({ id: contraindicadoEn.id });
      return filas.length > 0;
    },

    async agregarContraindicadoCon(input) {
      const fila = await executor
        .insert(contraindicadoCon)
        .values(input)
        .returning({ id: contraindicadoCon.id });
      return fila[0];
    },

    async quitarContraindicadoCon(idFarmaco, idRelacionado) {
      const ahora = new Date();
      const filas = await executor
        .update(contraindicadoCon)
        .set({ fechaBaja: ahora, fechaActualizacion: ahora })
        .where(
          and(
            eq(contraindicadoCon.idFarmaco, idFarmaco),
            eq(contraindicadoCon.idFarmacoRelacionado, idRelacionado),
            isNull(contraindicadoCon.fechaBaja),
          ),
        )
        .returning({ id: contraindicadoCon.id });
      return filas.length > 0;
    },
  };
}
