import { and, eq, isNull, or } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  condicion,
  contraindicadoCon,
  contraindicadoEn,
  farmaco,
  hospital,
  persona,
  usuario,
} from '../../db/schema/index.js';
import { ordenarTexto } from '../../lib/orden.js';

export type ContraindicadoEnListado = {
  id: string;
  nombreComercial: string;
};

export type UltimaModificacionCondicion = {
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  idHospital: string | null;
  hospitalNombre: string | null;
  fecha: Date;
};

export type CondicionListada = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
  /** Contexto de la ultima escritura (usuario y hospital activo). */
  ultimaModificacion: UltimaModificacionCondicion;
  /** Farmacos en los que esta contraindicada (par farmaco x condicion). */
  contraindicadoEn: ContraindicadoEnListado[];
};

export type CrearCondicionInput = {
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
};

export type EditarCondicionInput = Partial<CrearCondicionInput>;

/** Contexto de auditoria que viaja desde el request hasta las escrituras. */
export type ContextoCondicion = {
  idUsuario: string;
  idHospital: string | null;
};

/**
 * Catalogo global de condiciones y sus contraindicaciones. Ningun metodo se
 * acota por hospital: `condicion` no tiene `id_hospital`. El hospital del
 * contexto solo queda registrado como dato informativo de la ultima
 * modificacion.
 */
export interface CondicionRepository {
  listar(): Promise<CondicionListada[]>;
  /** Condicion activa (sin `fecha_baja`), para exigir 404 antes de escribir. */
  obtenerActiva(id: string): Promise<{ id: string } | undefined>;
  crear(
    input: CrearCondicionInput,
    contexto: ContextoCondicion,
  ): Promise<{ id: string }>;
  /** `false` si la condicion no existe o ya esta dada de baja. */
  editar(
    id: string,
    campos: EditarCondicionInput,
    contexto: ContextoCondicion,
  ): Promise<boolean>;
  /** Baja logica. `false` si la condicion no existe o ya esta dada de baja. */
  darDeBaja(id: string, contexto: ContextoCondicion): Promise<boolean>;
  existeFarmaco(id: string): Promise<boolean>;
  agregarContraindicadoEn(
    input: {
      idCondicion: string;
      idFarmaco: string;
    },
    contexto: ContextoCondicion,
  ): Promise<{ id: string }>;
  /**
   * Baja logica del par. `idContraindicado` es el fármaco vinculado: la fila
   * activa es unica por (id_farmaco, id_condicion), asi que el par se
   * identifica sin exponer la PK de la fila (el listado devuelve el id del
   * fármaco y con ese mismo id se quita). `false` si el par no esta activo.
   */
  quitarContraindicadoEn(
    idCondicion: string,
    idContraindicado: string,
    contexto: ContextoCondicion,
  ): Promise<boolean>;
  /**
   * La relacion entre dos farmacos es simetrica: se busca la pareja activa en
   * cualquiera de los dos sentidos para no duplicarla al agregarla al reves.
   */
  existeContraindicadoCon(
    idFarmaco: string,
    idRelacionado: string,
  ): Promise<boolean>;
  agregarContraindicadoCon(input: {
    idFarmaco: string;
    idFarmacoRelacionado: string;
  }): Promise<{ id: string }>;
  /** Baja logica del par, sin importar en que sentido se guardo. */
  quitarContraindicadoCon(
    idFarmaco: string,
    idRelacionado: string,
  ): Promise<boolean>;
}

function datosUltimaModificacion(contexto: ContextoCondicion) {
  return {
    idUsuarioUltimaModificacion: contexto.idUsuario,
    idHospitalUltimaModificacion: contexto.idHospital,
    fechaActualizacion: new Date(),
  };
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
          fechaActualizacion: condicion.fechaActualizacion,
          idUsuarioUltimaModificacion: condicion.idUsuarioUltimaModificacion,
          usuarioNombre: persona.nombre,
          usuarioApellido: persona.apellido,
          idHospitalUltimaModificacion: condicion.idHospitalUltimaModificacion,
          hospitalNombre: hospital.nombre,
        })
        .from(condicion)
        .leftJoin(
          usuario,
          eq(usuario.id, condicion.idUsuarioUltimaModificacion),
        )
        .leftJoin(persona, eq(persona.id, usuario.idPersona))
        .leftJoin(
          hospital,
          eq(hospital.id, condicion.idHospitalUltimaModificacion),
        )
        .where(isNull(condicion.fechaBaja))
        .orderBy(ordenarTexto(condicion.nombre, 'asc'));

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
        .orderBy(ordenarTexto(farmaco.nombreComercial, 'asc'));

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
        id: fila.id,
        nombre: fila.nombre,
        tipo: fila.tipo,
        descripcion: fila.descripcion,
        ultimaModificacion: {
          idUsuario: fila.idUsuarioUltimaModificacion,
          usuarioNombre: fila.usuarioNombre,
          usuarioApellido: fila.usuarioApellido,
          idHospital: fila.idHospitalUltimaModificacion,
          hospitalNombre: fila.hospitalNombre,
          fecha: fila.fechaActualizacion,
        },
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

    async crear(input, contexto) {
      const fila = await executor
        .insert(condicion)
        .values({ ...input, ...datosUltimaModificacion(contexto) })
        .returning({ id: condicion.id });
      return fila[0];
    },

    async editar(id, campos, contexto) {
      const filas = await executor
        .update(condicion)
        .set({ ...campos, ...datosUltimaModificacion(contexto) })
        .where(and(eq(condicion.id, id), isNull(condicion.fechaBaja)))
        .returning({ id: condicion.id });
      return filas.length > 0;
    },

    async darDeBaja(id, contexto) {
      const filas = await executor
        .update(condicion)
        .set({
          fechaBaja: new Date(),
          ...datosUltimaModificacion(contexto),
        })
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

    async agregarContraindicadoEn(input, contexto) {
      const fila = await executor
        .insert(contraindicadoEn)
        .values(input)
        .returning({ id: contraindicadoEn.id });
      await executor
        .update(condicion)
        .set(datosUltimaModificacion(contexto))
        .where(eq(condicion.id, input.idCondicion));
      return fila[0];
    },

    async quitarContraindicadoEn(idCondicion, idContraindicado, contexto) {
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
      if (filas.length > 0) {
        await executor
          .update(condicion)
          .set(datosUltimaModificacion(contexto))
          .where(eq(condicion.id, idCondicion));
      }
      return filas.length > 0;
    },

    async existeContraindicadoCon(idFarmaco, idRelacionado) {
      const fila = await executor
        .select({ id: contraindicadoCon.id })
        .from(contraindicadoCon)
        .where(
          and(
            or(
              and(
                eq(contraindicadoCon.idFarmaco, idFarmaco),
                eq(contraindicadoCon.idFarmacoRelacionado, idRelacionado),
              ),
              and(
                eq(contraindicadoCon.idFarmaco, idRelacionado),
                eq(contraindicadoCon.idFarmacoRelacionado, idFarmaco),
              ),
            ),
            isNull(contraindicadoCon.fechaBaja),
          ),
        )
        .limit(1);
      return fila[0] !== undefined;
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
            or(
              and(
                eq(contraindicadoCon.idFarmaco, idFarmaco),
                eq(contraindicadoCon.idFarmacoRelacionado, idRelacionado),
              ),
              and(
                eq(contraindicadoCon.idFarmaco, idRelacionado),
                eq(contraindicadoCon.idFarmacoRelacionado, idFarmaco),
              ),
            ),
            isNull(contraindicadoCon.fechaBaja),
          ),
        )
        .returning({ id: contraindicadoCon.id });
      return filas.length > 0;
    },
  };
}
