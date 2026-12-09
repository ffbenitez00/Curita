import {
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';

import { db, pool, type TransactionExecutor } from '../db.js';
import { argon2PasswordHasher } from '../lib/password.js';
import { ROLES } from '../modules/rol/rol.constants.js';
import {
  condicion,
  consultorio,
  contraindicadoCon,
  contraindicadoEn,
  enfermero,
  especialidad,
  estadoLote,
  estadoReceta,
  excipiente,
  farmaceuta,
  farmaco,
  farmacoEX,
  farmacoPA,
  hospital,
  lote,
  medico,
  medicoEspecialidad,
  paciente,
  permiso,
  permisoRol,
  persona,
  principioActivo,
  profesional,
  receta,
  retiro,
  rol,
  usuario,
  usuarioRol,
} from './schema/index.js';
import { CONDICIONES_SEED, ESPECIALIDADES_SEED } from './seeds/catalogo.js';
import { CONSULTORIOS_SEED } from './seeds/consultorios.js';
import {
  EXCIPIENTES_SEED,
  FARMACOS_SEED,
  LOTES_SEED,
  PRINCIPIOS_ACTIVOS_SEED,
} from './seeds/farmacia.js';
import { ASIGNACIONES_ROL_SEED, PERMISOS_SEED } from './seeds/permisos.js';
import { RECETAS_SEED } from './seeds/recetas.js';
import { seedActividad } from './seed-actividad.js';
import {
  PASSWORD_SEED,
  USUARIOS_SEED,
  type SubtipoProfesionalSeed,
  type UsuarioSeed,
} from './seeds/usuarios.js';
import { HOSPITALES_SEED } from './seed-data.js';
import { PACIENTES_SEED } from './seeds/pacientes.js';

/**
 * Seeds de catalogo.
 *
 * Todo se inserta contra la constraint que hace de unicidad, asi que correrlo
 * dos veces no duplica ni revienta nada. El orden importa por las FK: primero
 * lo que no depende de nadie, despues las tablas puente, y al final lo que
 * necesita resolver ids generados (`permiso_rol` y `consultorio`).
 */

async function seedHospitales(): Promise<number> {
  return db.transaction(async (tx) => {
    // `nombre`, `cuit` y `email` son claves unicas. Se reconcilia contra las
    // tres para que una fila sembrada con otro nombre (o con el mismo email)
    // no haga fallar el seed al intentar actualizar una clave ya tomada.
    const existentes = await tx.select().from(hospital);
    const porNombre = new Map<string, (typeof existentes)[number]>();
    const porCuit = new Map<string, (typeof existentes)[number]>();
    const porEmail = new Map<string, (typeof existentes)[number]>();

    function indexar(fila: (typeof existentes)[number]): void {
      porNombre.set(fila.nombre, fila);
      porCuit.set(fila.cuit, fila);
      if (fila.email) porEmail.set(fila.email.toLowerCase(), fila);
    }

    for (const fila of existentes) indexar(fila);

    let sincronizados = 0;

    for (const item of HOSPITALES_SEED) {
      const email = item.email.toLowerCase();
      const porNombreItem = porNombre.get(item.nombre);
      const porCuitItem = porCuit.get(item.cuit);
      const porEmailItem = porEmail.get(email);
      // El nombre manda porque el resto del seed resuelve hospitales por
      // nombre; el CUIT y el email son alternativas para BD ya sembradas.
      const destino = porNombreItem ?? porCuitItem ?? porEmailItem;

      if (!destino) {
        const [creado] = await tx.insert(hospital).values(item).returning();
        indexar(creado);
        sincronizados += 1;
        continue;
      }

      const nombreBloqueado =
        porNombreItem !== undefined && porNombreItem.id !== destino.id;
      const cuitBloqueado =
        porCuitItem !== undefined && porCuitItem.id !== destino.id;
      const emailBloqueado =
        porEmailItem !== undefined && porEmailItem.id !== destino.id;

      if (nombreBloqueado && cuitBloqueado) {
        console.warn(
          `  - hospital "${item.nombre}": nombre y CUIT pertenecen a filas distintas; se conserva la fila "${destino.nombre}".`,
        );
      }

      const campos = {
        ...(nombreBloqueado ? {} : { nombre: item.nombre }),
        ...(cuitBloqueado ? {} : { cuit: item.cuit }),
        ...(emailBloqueado ? {} : { email: item.email }),
        telefono: item.telefono,
        direccion: item.direccion,
        ciudad: item.ciudad,
        provincia: item.provincia,
        fechaActualizacion: new Date(),
      };

      const [actualizado] = await tx
        .update(hospital)
        .set(campos)
        .where(eq(hospital.id, destino.id))
        .returning();
      if (actualizado) indexar(actualizado);
      sincronizados += 1;
    }

    return sincronizados;
  });
}

/**
 * El catalogo de permisos es autoritativo: los que ya no estan en
 * `PERMISOS_SEED` se borran. Las FK de `permiso_rol` y `usuario_permiso`
 * sobre `permiso` son `onDelete: cascade`, asi que las asignaciones de un
 * permiso viejo desaparecen con el y no queda nada colgado en la matriz.
 */
async function purgarPermisosHuerfanos(): Promise<number> {
  const nombres = PERMISOS_SEED.map((item) => item.nombre);
  const borrados = await db
    .delete(permiso)
    .where(notInArray(permiso.nombre, nombres))
    .returning({ nombre: permiso.nombre });

  for (const fila of borrados) {
    console.warn(
      `  · permiso "${fila.nombre}" fuera del catalogo: eliminado con sus asignaciones`,
    );
  }
  return borrados.length;
}

async function seedPermisos(): Promise<number> {
  const nombres = PERMISOS_SEED.map((item) => item.nombre);
  const insertados = await db
    .insert(permiso)
    .values(PERMISOS_SEED)
    .onConflictDoUpdate({
      target: permiso.nombre,
      // El catalogo tambien es autoritativo para la descripcion: si cambia en
      // el seed, se refleja en la base sin una migracion de datos.
      set: {
        descripcion: sql`excluded.descripcion`,
        fechaActualizacion: new Date(),
      },
    })
    .returning({ nombre: permiso.nombre });

  // Un permiso del catalogo dado de baja no vuelve con el insert: choca contra
  // el unique de `nombre` y `listarActivos` lo seguira filtrando. Se reactiva
  // a mano para que el catalogo sea la unica fuente de verdad de `fecha_baja`.
  const reactivados = await db
    .update(permiso)
    .set({ fechaBaja: null, fechaActualizacion: new Date() })
    .where(and(inArray(permiso.nombre, nombres), isNotNull(permiso.fechaBaja)))
    .returning({ nombre: permiso.nombre });

  for (const fila of reactivados) {
    console.warn(
      `  · permiso "${fila.nombre}" estaba dado de baja: reactivado`,
    );
  }
  return insertados.length + reactivados.length;
}

/**
 * Alinea `permiso_rol` con `ASIGNACIONES_ROL_SEED` para los roles del
 * catalogo: borra lo que sobra (activa o dada de baja, el seed es
 * autoritativo), reactiva lo que volvio al catalogo y agrega lo que falta.
 * Una corrida sobre una base ya alineada no escribe nada.
 *
 * El catalogo de roles vive en la migracion `0002`/`0009`, asi que un rol
 * faltante se reporta en vez de fallar: el seed de datos no debe depender del
 * de roles. Los roles fuera del catalogo no se tocan.
 */
async function seedPermisoRol(): Promise<number> {
  const nombresRoles = Object.keys(ASIGNACIONES_ROL_SEED);
  const [idsPermiso, rolesActivos] = await Promise.all([
    db.select({ id: permiso.id, nombre: permiso.nombre }).from(permiso),
    db
      .select({ id: rol.id, nombre: rol.nombre })
      .from(rol)
      .where(isNull(rol.fechaBaja)),
  ]);

  const porNombre = new Map(idsPermiso.map((p) => [p.nombre, p.id]));

  // (idPermiso, idRol) que el catalogo pide, aplanado para comparar.
  const deseadas = new Map<string, { idPermiso: string; idRol: string }>();
  for (const [nombreRol, permisos] of Object.entries(ASIGNACIONES_ROL_SEED)) {
    const filaRol = rolesActivos.find((item) => item.nombre === nombreRol);
    if (!filaRol) {
      console.warn(
        `  · rol "${nombreRol}" no existe: se omite su matriz de permisos`,
      );
      continue;
    }

    for (const nombrePermiso of permisos) {
      const idPermiso = porNombre.get(nombrePermiso);
      if (!idPermiso) {
        console.warn(
          `  · permiso "${nombrePermiso}" no existe: se omite para ${nombreRol}`,
        );
        continue;
      }
      deseadas.set(`${idPermiso}:${filaRol.id}`, {
        idPermiso,
        idRol: filaRol.id,
      });
    }
  }

  const idsRoles = rolesActivos
    .filter((item) => nombresRoles.includes(item.nombre))
    .map((item) => item.id);

  const existentes =
    idsRoles.length === 0
      ? []
      : await db
          .select({
            idPermiso: permisoRol.idPermiso,
            idRol: permisoRol.idRol,
            fechaBaja: permisoRol.fechaBaja,
          })
          .from(permisoRol)
          .where(inArray(permisoRol.idRol, idsRoles));

  const sobran: Array<{ idPermiso: string; idRol: string }> = [];
  const volver: Array<{ idPermiso: string; idRol: string }> = [];
  const faltantes: Array<{ idPermiso: string; idRol: string }> = [];

  for (const fila of existentes) {
    const clave = `${fila.idPermiso}:${fila.idRol}`;
    if (!deseadas.has(clave)) {
      sobran.push({ idPermiso: fila.idPermiso, idRol: fila.idRol });
    } else if (fila.fechaBaja !== null) {
      volver.push({ idPermiso: fila.idPermiso, idRol: fila.idRol });
    }
  }

  for (const deseada of deseadas.values()) {
    const clave = `${deseada.idPermiso}:${deseada.idRol}`;
    if (!existentes.some((f) => `${f.idPermiso}:${f.idRol}` === clave)) {
      faltantes.push(deseada);
    }
  }

  let escrituras = 0;

  if (sobran.length > 0) {
    const borrados = await db
      .delete(permisoRol)
      .where(
        or(
          ...sobran.map((fila) =>
            and(
              eq(permisoRol.idPermiso, fila.idPermiso),
              eq(permisoRol.idRol, fila.idRol),
            ),
          ),
        ),
      )
      .returning({ idRol: permisoRol.idRol });
    escrituras += borrados.length;
  }

  if (volver.length > 0) {
    const reactivadas = await db
      .update(permisoRol)
      .set({ fechaBaja: null, fechaActualizacion: new Date() })
      .where(
        or(
          ...volver.map((fila) =>
            and(
              eq(permisoRol.idPermiso, fila.idPermiso),
              eq(permisoRol.idRol, fila.idRol),
            ),
          ),
        ),
      )
      .returning({ idRol: permisoRol.idRol });
    escrituras += reactivadas.length;
  }

  if (faltantes.length > 0) {
    const insertadas = await db
      .insert(permisoRol)
      .values(faltantes)
      .onConflictDoNothing()
      .returning({ idRol: permisoRol.idRol });
    escrituras += insertadas.length;
  }

  return escrituras;
}

async function seedEspecialidades(): Promise<number> {
  const rows = await db
    .insert(especialidad)
    .values(ESPECIALIDADES_SEED)
    .onConflictDoNothing()
    .returning({ nombre: especialidad.nombre });
  return rows.length;
}

async function seedCondiciones(): Promise<number> {
  const rows = await db
    .insert(condicion)
    .values(CONDICIONES_SEED)
    .onConflictDoNothing()
    .returning({ nombre: condicion.nombre });
  return rows.length;
}

/**
 * `principio_activo`, `excipiente` y `farmaco` no tienen indice unico en el
 * schema, asi que `onConflictDoNothing` no evita nada y cada corrida duplicaria
 * el catalogo. Se filtran contra lo que ya esta en base por su clave natural.
 */
function sinRepetir<T extends Record<K, string>, K extends keyof T>(
  filas: readonly T[],
  existentes: Set<string>,
  clave: K,
): T[] {
  const nuevas: T[] = [];
  for (const fila of filas) {
    const valor = fila[clave];
    if (existentes.has(valor)) {
      continue;
    }
    existentes.add(valor);
    nuevas.push(fila);
  }
  return nuevas;
}

async function seedPrincipiosActivos(): Promise<number> {
  const existentes = new Set(
    (
      await db
        .select({ nombre: principioActivo.nombreGenerico })
        .from(principioActivo)
    ).map((fila) => fila.nombre),
  );
  const nuevas = sinRepetir(
    PRINCIPIOS_ACTIVOS_SEED,
    existentes,
    'nombreGenerico',
  );

  if (nuevas.length === 0) {
    return 0;
  }

  const rows = await db
    .insert(principioActivo)
    .values(nuevas)
    .returning({ nombre: principioActivo.nombreGenerico });
  return rows.length;
}

async function seedExcipientes(): Promise<number> {
  const existentes = new Set(
    (
      await db.select({ nombre: excipiente.nombreGenerico }).from(excipiente)
    ).map((fila) => fila.nombre),
  );
  const nuevas = sinRepetir(EXCIPIENTES_SEED, existentes, 'nombreGenerico');

  if (nuevas.length === 0) {
    return 0;
  }

  const rows = await db
    .insert(excipiente)
    .values(nuevas)
    .returning({ nombre: excipiente.nombreGenerico });
  return rows.length;
}

/**
 * Farmacos y sus puentes. Se resuelve cada id por su clave natural (nombre
 * comercial, nombre generico) porque todos son `gen_random_uuid()`.
 */
async function seedFarmacia(): Promise<{
  farmaco: number;
  farmacoPA: number;
  farmacoEX: number;
  contraindicadoEn: number;
  contraindicadoCon: number;
}> {
  const existentes = new Set(
    (await db.select({ nombre: farmaco.nombreComercial }).from(farmaco)).map(
      (fila) => fila.nombre,
    ),
  );
  const nuevos = sinRepetir(
    FARMACOS_SEED.map((item) => ({
      nombreComercial: item.nombreComercial,
      gtin: item.gtin,
      presentacion: item.presentacion,
      cantidad: item.cantidad,
      unidad: item.unidad,
      laboratorio: item.laboratorio,
    })),
    existentes,
    'nombreComercial',
  );

  const farmacoInsertados =
    nuevos.length === 0
      ? []
      : await db
          .insert(farmaco)
          .values(nuevos)
          .returning({ nombre: farmaco.nombreComercial });

  // La migracion 0017 backfillea las filas existentes con un rango provisional
  // para poder poner `gtin` NOT NULL. El seed es la fuente de verdad del
  // catalogo: nombre, GTIN, presentacion y contenido del envase se aplican aca,
  // en cada corrida. Sin esto, una base ya sembrada conservaria el contenido
  // viejo (dosis por unidad en vez del total del envase).
  for (const item of FARMACOS_SEED) {
    await db
      .update(farmaco)
      .set({
        gtin: item.gtin,
        presentacion: item.presentacion,
        cantidad: item.cantidad,
        unidad: item.unidad,
        laboratorio: item.laboratorio,
        fechaActualizacion: new Date(),
      })
      .where(eq(farmaco.nombreComercial, item.nombreComercial));
  }

  const [principios, excipientes, condiciones, todosFarmacos] =
    await Promise.all([
      db
        .select({
          id: principioActivo.id,
          nombre: principioActivo.nombreGenerico,
        })
        .from(principioActivo),
      db
        .select({ id: excipiente.id, nombre: excipiente.nombreGenerico })
        .from(excipiente),
      db.select({ id: condicion.id, nombre: condicion.nombre }).from(condicion),
      db
        .select({ id: farmaco.id, nombre: farmaco.nombreComercial })
        .from(farmaco),
    ]);

  const idPA = new Map(principios.map((p) => [p.nombre, p.id]));
  const idEX = new Map(excipientes.map((e) => [e.nombre, e.id]));
  const idCondicion = new Map(condiciones.map((c) => [c.nombre, c.id]));
  const idFarmaco = new Map(todosFarmacos.map((f) => [f.nombre, f.id]));

  const filasPA: Array<{ idFarmaco: string; idPrincipioActivo: string }> = [];
  const filasEX: Array<{
    idFarmaco: string;
    idExcipiente: string;
    funcion: string;
  }> = [];
  const filasEN: Array<{ idFarmaco: string; idCondicion: string }> = [];
  const filasCON: Array<{ idFarmaco: string; idFarmacoRelacionado: string }> =
    [];

  for (const item of FARMACOS_SEED) {
    const idF = idFarmaco.get(item.nombreComercial);
    if (!idF) continue;

    const principio = idPA.get(item.principioActivo);
    if (principio)
      filasPA.push({ idFarmaco: idF, idPrincipioActivo: principio });

    for (const [nombreExcipiente, funcion] of item.excipientes) {
      const excipiente = idEX.get(nombreExcipiente);
      if (excipiente) {
        filasEX.push({ idFarmaco: idF, idExcipiente: excipiente, funcion });
      }
    }

    for (const nombreCondicion of item.contraindicadoEn) {
      const condicion = idCondicion.get(nombreCondicion);
      if (condicion) filasEN.push({ idFarmaco: idF, idCondicion: condicion });
    }

    for (const nombreRelacionado of item.contraindicadoCon) {
      const relacionado = idFarmaco.get(nombreRelacionado);
      // El check `contraindicado_con_distintos_check` prohibe el par consigo mismo.
      if (relacionado && relacionado !== idF) {
        filasCON.push({ idFarmaco: idF, idFarmacoRelacionado: relacionado });
      }
    }
  }

  const cuenta = async (
    cantidad: number,
    insertar: () => Promise<unknown[]>,
  ): Promise<number> => (cantidad === 0 ? 0 : (await insertar()).length);

  const [nPA, nEX, nEN, nCON] = await Promise.all([
    cuenta(filasPA.length, () =>
      db.insert(farmacoPA).values(filasPA).onConflictDoNothing().returning(),
    ),
    cuenta(filasEX.length, () =>
      db.insert(farmacoEX).values(filasEX).onConflictDoNothing().returning(),
    ),
    cuenta(filasEN.length, () =>
      db
        .insert(contraindicadoEn)
        .values(filasEN)
        .onConflictDoNothing()
        .returning(),
    ),
    cuenta(filasCON.length, () =>
      db
        .insert(contraindicadoCon)
        .values(filasCON)
        .onConflictDoNothing()
        .returning(),
    ),
  ]);

  return {
    farmaco: farmacoInsertados.length,
    farmacoPA: nPA,
    farmacoEX: nEX,
    contraindicadoEn: nEN,
    contraindicadoCon: nCON,
  };
}

/**
 * Consultorios por hospital. El indice unico es `(id_hospital, numero)` sobre
 * una columna generada, asi que no hay conflicto que pueda resolver `onConflict`:
 * se filtra lo que ya existe antes de insertar.
 */
async function seedConsultorios(): Promise<number> {
  const idsHospital = await db
    .select({ id: hospital.id, nombre: hospital.nombre })
    .from(hospital);

  const porNombre = new Map(idsHospital.map((h) => [h.nombre, h.id]));

  const existentes = await db
    .select({ idHospital: consultorio.idHospital, numero: consultorio.numero })
    .from(consultorio)
    .where(isNull(consultorio.fechaBaja));

  const yaEsta = new Set(existentes.map((c) => `${c.idHospital}:${c.numero}`));

  const faltantes: Array<{ idHospital: string; numero: number }> = [];
  for (const item of CONSULTORIOS_SEED) {
    const idHospital = porNombre.get(item.hospital);
    if (!idHospital) {
      console.warn(
        `  · hospital "${item.hospital}" no existe: se omite su consultorio`,
      );
      continue;
    }
    const clave = `${idHospital}:${item.numero}`;
    if (!yaEsta.has(clave)) {
      yaEsta.add(clave);
      faltantes.push({ idHospital, numero: item.numero });
    }
  }

  if (faltantes.length === 0) {
    return 0;
  }

  const rows = await db
    .insert(consultorio)
    .values(faltantes)
    .returning({ id: consultorio.id });
  return rows.length;
}

async function contar(tabla: PgTable): Promise<number> {
  return db.$count(tabla);
}

/**
 * Tabla de cada subtipo profesional. Las tres tienen la misma forma, asi que se
 * manejan con un solo helper apesar de ser tablas distintas.
 */
type TablaSubtipoProfesional =
  typeof medico | typeof enfermero | typeof farmaceuta;

const TABLA_SUBTIPO: Record<SubtipoProfesionalSeed, TablaSubtipoProfesional> = {
  medico,
  enfermero,
  farmaceuta,
};

/** Cuantas filas escribio `alinearUsuarioSemilla`, por tabla. */
type ConteoUsuarios = {
  persona: number;
  usuario: number;
  usuarioRol: number;
  profesional: number;
  subtipos: number;
  especialidades: number;
};

/** `ConteoUsuarios` mas las cuentas que no se pudieron sembrar. */
type ResumenUsuarios = ConteoUsuarios & { omitidos: number };

/**
 * `password_hash` es argon2id salado, asi que el hash guardado nunca coincide
 * con el recien generado. Verificarlo contra la password del seed es la unica
 * forma de saber si ya esta alineado sin escribir en cada corrida.
 *
 * Ojo con el orden: `PasswordHasher.verify` recibe la password primero y el
 * hash segundo, al reves de `argon2.verify`.
 */
async function passwordYaEsDelSeed(hash: string): Promise<boolean> {
  try {
    return await argon2PasswordHasher.verify(PASSWORD_SEED, hash);
  } catch {
    return false;
  }
}

/**
 * Inserta el subtipo del profesional si falta, o lo reactiva si estaba dado de
 * baja. Una fila activa se deja como esta: no es del seed que la actualice.
 */
async function asegurarSubtipoProfesional(
  tx: TransactionExecutor,
  tabla: TablaSubtipoProfesional,
  idPersona: string,
  numeroMatricula: string,
): Promise<boolean> {
  const [actual] = await tx
    .select({ fechaBaja: tabla.fechaBaja })
    .from(tabla)
    .where(eq(tabla.idPersona, idPersona));

  if (actual && !actual.fechaBaja) {
    return false;
  }

  if (actual) {
    await tx
      .update(tabla)
      .set({ fechaBaja: null, fechaActualizacion: new Date() })
      .where(eq(tabla.idPersona, idPersona));
    return true;
  }

  await tx.insert(tabla).values({ idPersona, numeroMatricula });
  return true;
}

/**
 * Deja el `usuario` de una persona activo, con la password compartida y sin
 * `must_change_password`. Escribe solo si difiere de la base, asi que repetir el
 * seed no genera updates. Devuelve el id para poder asignarle roles.
 */
async function asegurarUsuario(
  tx: TransactionExecutor,
  idPersona: string,
  passwordHash: string,
): Promise<{ idUsuario: string; creado: boolean }> {
  const [usuarioActual] = await tx
    .select({
      id: usuario.id,
      passwordHash: usuario.passwordHash,
      fechaBaja: usuario.fechaBaja,
    })
    .from(usuario)
    .where(eq(usuario.idPersona, idPersona));

  if (!usuarioActual) {
    const [nuevo] = await tx
      .insert(usuario)
      .values({ idPersona, passwordHash, mustChangePassword: false })
      .returning({ id: usuario.id });
    return { idUsuario: nuevo.id, creado: true };
  }

  const alineado =
    !usuarioActual.fechaBaja &&
    (await passwordYaEsDelSeed(usuarioActual.passwordHash));

  if (!alineado) {
    await tx
      .update(usuario)
      .set({ passwordHash, mustChangePassword: false, fechaBaja: null })
      .where(eq(usuario.id, usuarioActual.id));
    return { idUsuario: usuarioActual.id, creado: true };
  }

  return { idUsuario: usuarioActual.id, creado: false };
}

/**
 * Deja activa la asignacion de rol de un usuario, reactivandola si estaba dada
 * de baja. Devuelve `true` si escribio (alta o reactivacion).
 */
async function asegurarAsignacionRol(
  tx: TransactionExecutor,
  idUsuario: string,
  idRol: string,
  idHospital: string | null,
): Promise<boolean> {
  const asignaciones = await tx
    .select({ id: usuarioRol.id, fechaBaja: usuarioRol.fechaBaja })
    .from(usuarioRol)
    .where(
      and(
        eq(usuarioRol.idUsuario, idUsuario),
        eq(usuarioRol.idRol, idRol),
        idHospital === null
          ? isNull(usuarioRol.idHospital)
          : eq(usuarioRol.idHospital, idHospital),
      ),
    );

  if (asignaciones.some((fila) => fila.fechaBaja === null)) {
    return false;
  }

  const [dadaDeBaja] = asignaciones;
  if (dadaDeBaja) {
    await tx
      .update(usuarioRol)
      .set({ fechaBaja: null, fechaActualizacion: new Date() })
      .where(eq(usuarioRol.id, dadaDeBaja.id));
  } else {
    await tx.insert(usuarioRol).values({ idUsuario, idRol, idHospital });
  }
  return true;
}

/**
 * Deja a un usuario de demostracion en el estado que el seed promete: la
 * persona existe, el `usuario` esta activo con la password compartida y sin
 * `must_change_password`, y el subtipo (profesional o paciente) y la asignacion
 * de rol estan dados de alta.
 *
 * Escribe solo lo que difiere de la base, asi que correrla de nuevo no genera
 * updates. La `persona` es la unica tabla que no se toca si ya existe: sus
 * datos son los que se cargaron a mano (el super admin viene del registro) y
 * sobreescribirlos seria destructivo.
 */
async function alinearUsuarioSemilla(
  tx: TransactionExecutor,
  item: UsuarioSeed,
  datos: {
    idRol: string;
    idHospital: string | null;
    passwordHash: string;
    idEspecialidadPorNombre: Map<string, string>;
  },
): Promise<ConteoUsuarios> {
  const conteo: ConteoUsuarios = {
    persona: 0,
    usuario: 0,
    usuarioRol: 0,
    profesional: 0,
    subtipos: 0,
    especialidades: 0,
  };

  const [creada] = await tx
    .insert(persona)
    .values({
      nombre: item.nombre,
      apellido: item.apellido,
      numeroDocumento: item.numeroDocumento,
      fechaNacimiento: item.fechaNacimiento,
      sexo: item.sexo,
      telefono: item.telefono,
      email: item.email,
      domicilio: item.domicilio,
    })
    .onConflictDoNothing()
    .returning({ id: persona.id });

  if (creada) {
    conteo.persona = 1;
  }

  // `onConflictDoNothing` no distingue por que no se inserto, asi que la clave
  // natural se resuelve contra la base con el mismo `lower` del indice unico.
  const idPersona =
    creada?.id ??
    (
      await tx
        .select({ id: persona.id })
        .from(persona)
        .where(sql`lower(${persona.email}) = ${item.email.toLowerCase()}`)
    )[0]?.id;

  if (!idPersona) {
    // `onConflictDoNothing` sin target tambien se come el choque de
    // `numero_documento_unique`, y `persona` no tiene baja logica para
    // reutilizarla. Sin este error la cuenta se saltearia en silencio.
    const [ocupado] = await tx
      .select({ email: persona.email })
      .from(persona)
      .where(eq(persona.numeroDocumento, item.numeroDocumento));

    throw new Error(
      `el documento ${item.numeroDocumento} ya pertenece a ${ocupado?.email ?? 'otra persona'}`,
    );
  }

  const { idUsuario, creado: usuarioCreado } = await asegurarUsuario(
    tx,
    idPersona,
    datos.passwordHash,
  );
  if (usuarioCreado) {
    conteo.usuario = 1;
  }

  if (item.subtipoProfesional && item.numeroMatricula) {
    const [profesionalActual] = await tx
      .select({ fechaBaja: profesional.fechaBaja })
      .from(profesional)
      .where(eq(profesional.idPersona, idPersona));

    if (!profesionalActual) {
      await tx.insert(profesional).values({ idPersona });
      conteo.profesional = 1;
    } else if (profesionalActual.fechaBaja) {
      await tx
        .update(profesional)
        .set({ fechaBaja: null, fechaActualizacion: new Date() })
        .where(eq(profesional.idPersona, idPersona));
      conteo.profesional = 1;
    }

    const restaurado = await asegurarSubtipoProfesional(
      tx,
      TABLA_SUBTIPO[item.subtipoProfesional],
      idPersona,
      item.numeroMatricula,
    );
    if (restaurado) {
      conteo.subtipos = 1;
    }
  }

  if (item.especialidades && item.especialidades.length > 0) {
    for (const nombre of item.especialidades) {
      const idEspecialidad = datos.idEspecialidadPorNombre.get(nombre);
      if (!idEspecialidad) {
        console.warn(
          `  · especialidad "${nombre}" no existe: se omite para ${item.email}`,
        );
        continue;
      }

      const [actual] = await tx
        .select({
          id: medicoEspecialidad.id,
          fechaBaja: medicoEspecialidad.fechaBaja,
        })
        .from(medicoEspecialidad)
        .where(
          and(
            eq(medicoEspecialidad.idPersona, idPersona),
            eq(medicoEspecialidad.idEspecialidad, idEspecialidad),
          ),
        );

      if (actual && !actual.fechaBaja) {
        continue;
      }

      if (actual) {
        await tx
          .update(medicoEspecialidad)
          .set({ fechaBaja: null, fechaActualizacion: new Date() })
          .where(eq(medicoEspecialidad.id, actual.id));
      } else {
        await tx
          .insert(medicoEspecialidad)
          .values({ idPersona, idEspecialidad });
      }
      conteo.especialidades += 1;
    }
  }

  if (item.rol === ROLES.PACIENTE) {
    const [pacienteActual] = await tx
      .select({ fechaBaja: paciente.fechaBaja })
      .from(paciente)
      .where(eq(paciente.idPersona, idPersona));

    if (!pacienteActual) {
      await tx.insert(paciente).values({ idPersona });
      conteo.subtipos = 1;
    } else if (pacienteActual.fechaBaja) {
      await tx
        .update(paciente)
        .set({ fechaBaja: null, fechaActualizacion: new Date() })
        .where(eq(paciente.idPersona, idPersona));
      conteo.subtipos = 1;
    }
  }

  const asignacionCreada = await asegurarAsignacionRol(
    tx,
    idUsuario,
    datos.idRol,
    datos.idHospital,
  );
  if (asignacionCreada) {
    conteo.usuarioRol = 1;
  }

  return conteo;
}

/**
 * Usuarios de demostracion, uno por rol.
 *
 * La clave natural es `lower(persona.email)`: es el unico indice unico que
 * permite reconocer a un usuario sembrado sin depender de ids generados. Cada
 * entrada corre en su propia transaccion para que un fallo no deje a medias la
 * persona, el usuario y su asignacion de rol, y para que el error no corte el
 * seed de las demas cuentas.
 */

/**
 * Pacientes de demostracion: persona + paciente, y cuenta de portal (rol
 * `PACIENTE`) para los que declaran `conUsuario`. Idempotente por
 * `numero_documento` (UNIQUE de `persona`); la `persona` existente no se toca
 * salvo para completar el email que la cuenta necesita como clave natural.
 */
async function seedPacientes(): Promise<{
  insertados: number;
  cuentas: number;
  enBase: number;
}> {
  const hayCuentas = PACIENTES_SEED.some((item) => item.conUsuario);

  const idRolPaciente = hayCuentas
    ? (
        await db
          .select({ id: rol.id })
          .from(rol)
          .where(and(eq(rol.nombre, ROLES.PACIENTE), isNull(rol.fechaBaja)))
      )[0]?.id
    : undefined;

  if (hayCuentas && !idRolPaciente) {
    console.warn(
      `  · rol "${ROLES.PACIENTE}" no existe: los pacientes con cuenta quedan sin usuario`,
    );
  }

  const passwordHash =
    idRolPaciente === undefined
      ? null
      : await argon2PasswordHasher.hash(PASSWORD_SEED);

  let insertados = 0;
  let cuentas = 0;
  let omitidos = 0;

  for (const item of PACIENTES_SEED) {
    try {
      const resultado = await db.transaction(async (tx) => {
        const [creada] = await tx
          .insert(persona)
          .values({
            nombre: item.nombre,
            apellido: item.apellido,
            numeroDocumento: item.numeroDocumento,
            fechaNacimiento: item.fechaNacimiento,
            sexo: item.sexo,
            telefono: item.telefono ?? null,
            email: item.email ?? null,
            domicilio: item.domicilio ?? null,
          })
          .onConflictDoNothing()
          .returning({ id: persona.id });

        // `onConflictDoNothing` no distingue por que no se inserto; la clave
        // natural se resuelve contra la base por `numero_documento`.
        let existente: { id: string; email: string | null } | undefined;
        if (!creada) {
          [existente] = await tx
            .select({ id: persona.id, email: persona.email })
            .from(persona)
            .where(eq(persona.numeroDocumento, item.numeroDocumento));
        }

        const idPersona = creada?.id ?? existente?.id;

        if (!idPersona) {
          throw new Error(
            `no se pudo resolver la persona con documento ${item.numeroDocumento}`,
          );
        }

        // La persona existente no se sobreescribe, pero si le falta el email
        // (null) y el seed declara uno, se completa: es la clave natural de la
        // cuenta de portal y de las altas por email.
        if (item.email && existente && existente.email === null) {
          await tx
            .update(persona)
            .set({ email: item.email, fechaActualizacion: new Date() })
            .where(eq(persona.id, idPersona));
        }

        const [pacienteActual] = await tx
          .select({ fechaBaja: paciente.fechaBaja })
          .from(paciente)
          .where(eq(paciente.idPersona, idPersona));

        let pacienteInsertado = 0;
        if (!pacienteActual) {
          await tx.insert(paciente).values({
            idPersona,
            obraSocial: item.obraSocial ?? null,
          });
          pacienteInsertado = 1;
        } else if (pacienteActual.fechaBaja) {
          await tx
            .update(paciente)
            .set({
              fechaBaja: null,
              obraSocial: item.obraSocial ?? null,
              fechaActualizacion: new Date(),
            })
            .where(eq(paciente.idPersona, idPersona));
          pacienteInsertado = 1;
        }

        if (!(item.conUsuario && idRolPaciente && passwordHash)) {
          return { paciente: pacienteInsertado, cuenta: 0 };
        }

        const { idUsuario, creado } = await asegurarUsuario(
          tx,
          idPersona,
          passwordHash,
        );
        const asignada = await asegurarAsignacionRol(
          tx,
          idUsuario,
          idRolPaciente,
          null,
        );

        return {
          paciente: pacienteInsertado,
          cuenta: creado || asignada ? 1 : 0,
        };
      });

      insertados += resultado.paciente;
      cuentas += resultado.cuenta;
    } catch (error: unknown) {
      omitidos++;
      console.warn(
        `  · ${item.apellido}, ${item.nombre} (DNI ${item.numeroDocumento}) NO se pudo sembrar: ${(error as Error).message}`,
      );
    }
  }

  if (omitidos > 0) {
    console.warn(
      `  · ${omitidos} de ${PACIENTES_SEED.length} pacientes no se pudieron sembrar`,
    );
  }

  return {
    insertados,
    cuentas,
    enBase: await contar(paciente),
  };
}

async function seedUsuarios(): Promise<ResumenUsuarios> {
  const [rolesActivos, idsHospital, especialidadesActivas] = await Promise.all([
    db
      .select({ id: rol.id, nombre: rol.nombre })
      .from(rol)
      .where(isNull(rol.fechaBaja)),
    db.select({ id: hospital.id, nombre: hospital.nombre }).from(hospital),
    db
      .select({ id: especialidad.id, nombre: especialidad.nombre })
      .from(especialidad)
      .where(isNull(especialidad.fechaBaja)),
  ]);

  const idRolPorNombre = new Map(rolesActivos.map((r) => [r.nombre, r.id]));
  const idHospitalPorNombre = new Map(idsHospital.map((h) => [h.nombre, h.id]));
  const idEspecialidadPorNombre = new Map(
    especialidadesActivas.map((e) => [e.nombre, e.id]),
  );

  // Las ocho cuentas comparten password, as que alcanza con hashear una vez.
  const passwordHash = await argon2PasswordHasher.hash(PASSWORD_SEED);

  const total: ResumenUsuarios = {
    persona: 0,
    usuario: 0,
    usuarioRol: 0,
    profesional: 0,
    subtipos: 0,
    especialidades: 0,
    omitidos: 0,
  };

  for (const item of USUARIOS_SEED) {
    const idRol = idRolPorNombre.get(item.rol);
    if (!idRol) {
      console.warn(`  · rol "${item.rol}" no existe: se omite a ${item.email}`);
      continue;
    }

    let idHospital: string | null = null;
    if (item.hospital !== null) {
      const encontrado = idHospitalPorNombre.get(item.hospital);
      if (!encontrado) {
        console.warn(
          `  · hospital "${item.hospital}" no existe: se omite a ${item.email}`,
        );
        continue;
      }
      idHospital = encontrado;
    }

    try {
      const conteo = await db.transaction((tx) =>
        alinearUsuarioSemilla(tx, item, {
          idRol,
          idHospital,
          passwordHash,
          idEspecialidadPorNombre,
        }),
      );
      total.persona += conteo.persona;
      total.usuario += conteo.usuario;
      total.usuarioRol += conteo.usuarioRol;
      total.profesional += conteo.profesional;
      total.subtipos += conteo.subtipos;
      total.especialidades += conteo.especialidades;
    } catch (error: unknown) {
      total.omitidos++;
      console.warn(
        `  · ${item.email} NO se pudo sembrar (${item.rol}): ${(error as Error).message}`,
      );
    }
  }

  return total;
}

/**
 * Lotes de ejemplo con stock por hospital, y el retiro sin receta que consume
 * un lote `consumido`.
 *
 * `id` fijo + `onConflictDoNothing` es la clave de idempotencia: como el lote no
 * tiene clave natural, su UUID es lo unico que lo identifica entre corridas. El
 * lote se inserta con todo su stock y, si trae `retiroInicial`, se descuenta en
 * la misma transaccion (el retiro se asienta con `id_receta` en NULL).
 */
async function seedLotes(): Promise<number> {
  const [hospitalesDb, farmacosDb] = await Promise.all([
    db.select({ id: hospital.id, nombre: hospital.nombre }).from(hospital),
    db
      .select({ id: farmaco.id, nombre: farmaco.nombreComercial })
      .from(farmaco),
  ]);

  const idHospital = new Map(hospitalesDb.map((h) => [h.nombre, h.id]));
  const idFarmaco = new Map(farmacosDb.map((f) => [f.nombre, f.id]));

  let insertados = 0;

  for (const item of LOTES_SEED) {
    const hospitalId = idHospital.get(item.hospital);
    const farmacoId = idFarmaco.get(item.farmaco);
    if (!hospitalId || !farmacoId) {
      console.warn(
        `  · lote ${item.id} omitido: hospital o farmaco inexistente`,
      );
      continue;
    }

    const creado = await db.transaction(async (tx) => {
      const [fila] = await tx
        .insert(lote)
        .values({
          id: item.id,
          codigoLote: item.codigoLote,
          idHospital: hospitalId,
          idFarmaco: farmacoId,
          fechaFabricacion: aFecha(item.fechaFabricacion),
          fechaVencimiento: aFecha(item.fechaVencimiento),
          cantidad: item.cantidad,
          // Arranca con todo el stock; el retiro inicial, si hay, lo baja.
          cantidadDisponible: item.cantidad,
        })
        .onConflictDoNothing({ target: lote.id })
        .returning({ id: lote.id });

      if (!fila) {
        return false;
      }

      await tx.insert(estadoLote).values({
        idLote: item.id,
        idUsuario: null,
        estado: item.estado,
      });

      if (item.retiroInicial) {
        await tx
          .update(lote)
          .set({
            cantidadDisponible: sql`${lote.cantidadDisponible} - ${item.retiroInicial.cantidad}`,
          })
          .where(eq(lote.id, item.id));

        await tx.insert(retiro).values({
          id: item.retiroInicial.id,
          idLote: item.id,
          idReceta: null,
          numeroEstadoReceta: null,
          cantidad: item.retiroInicial.cantidad,
          fechaRetiro: item.retiroInicial.fechaRetiro,
          observacion: item.retiroInicial.observacion,
        });
      }

      return true;
    });

    if (creado) {
      insertados++;
    }
  }

  return insertados;
}

/**
 * Recetas de ejemplo y sus retiros. El retiro descuenta el lote en la misma
 * transaccion que crea la receta: si algo falla, ni la receta ni el stock quedan
 * a medias.
 *
 * Idempotencia por `id` fijo: si la receta ya existia, se saltea entera, asi el
 * lote no se vuelve a descontar.
 */
async function seedRecetas(): Promise<{
  recetas: number;
  retiros: number;
  omitidos: number;
}> {
  const [hospitalesDb, farmacosDb, pacientesDb, medicosDb] = await Promise.all([
    db.select({ id: hospital.id, nombre: hospital.nombre }).from(hospital),
    db
      .select({ id: farmaco.id, nombre: farmaco.nombreComercial })
      .from(farmaco),
    db
      .select({
        idPersona: paciente.idPersona,
        numeroDocumento: persona.numeroDocumento,
      })
      .from(paciente)
      .innerJoin(persona, eq(persona.id, paciente.idPersona)),
    db
      .select({ idPersona: medico.idPersona, email: persona.email })
      .from(medico)
      .innerJoin(persona, eq(persona.id, medico.idPersona)),
  ]);

  const idHospital = new Map(hospitalesDb.map((h) => [h.nombre, h.id]));
  const idFarmaco = new Map(farmacosDb.map((f) => [f.nombre, f.id]));
  const idPaciente = new Map(
    pacientesDb.map((p) => [p.numeroDocumento, p.idPersona]),
  );
  const idMedico = new Map(
    medicosDb
      .filter(
        (m): m is { idPersona: string; email: string } => m.email !== null,
      )
      .map((m) => [m.email.toLowerCase(), m.idPersona]),
  );

  let recetas = 0;
  let retiros = 0;
  let omitidos = 0;

  for (const item of RECETAS_SEED) {
    const hospitalId = idHospital.get(item.hospital);
    const farmacoId = idFarmaco.get(item.farmaco);
    const pacienteId = idPaciente.get(item.pacienteDocumento);
    const medicoId = idMedico.get(item.medicoEmail.toLowerCase());

    if (!hospitalId || !farmacoId || !pacienteId || !medicoId) {
      omitidos++;
      console.warn(
        `  · receta ${item.id} omitida: falta hospital, farmaco, paciente o medico`,
      );
      continue;
    }

    try {
      const conteo = await db.transaction(async (tx) => {
        const [fila] = await tx
          .insert(receta)
          .values({
            id: item.id,
            idHospital: hospitalId,
            idPaciente: pacienteId,
            idPersona: medicoId,
            idFarmaco: farmacoId,
            unidades: item.unidades,
            dosis: item.dosis,
            descripcion: item.descripcion,
            fechaVencimiento: item.fechaVencimiento,
          })
          .onConflictDoNothing({ target: receta.id })
          .returning({ id: receta.id });

        if (!fila) {
          return { receta: 0, retiros: 0 };
        }

        const [estado] = await tx
          .insert(estadoReceta)
          .values({
            idReceta: item.id,
            idUsuario: null,
            estado: item.estado,
          })
          .returning({ numero: estadoReceta.numero });

        let creados = 0;
        for (const retiroItem of item.retiros) {
          // Mismo guard que el repositorio: el descuento y la verificacion de
          // stock van en la misma sentencia.
          const [descontado] = await tx
            .update(lote)
            .set({
              cantidadDisponible: sql`${lote.cantidadDisponible} - ${retiroItem.cantidad}`,
            })
            .where(
              and(
                eq(lote.id, retiroItem.idLote),
                isNull(lote.fechaBaja),
                sql`${lote.cantidadDisponible} >= ${retiroItem.cantidad}`,
              ),
            )
            .returning({ cantidadDisponible: lote.cantidadDisponible });

          if (!descontado) {
            throw new Error(
              `el lote ${retiroItem.idLote} no tiene stock para el retiro de la receta ${item.id}`,
            );
          }

          await tx.insert(retiro).values({
            id: retiroItem.id,
            idLote: retiroItem.idLote,
            idReceta: item.id,
            numeroEstadoReceta: estado.numero,
            cantidad: retiroItem.cantidad,
            fechaRetiro: retiroItem.fechaRetiro,
            observacion: retiroItem.observacion,
          });

          creados++;
        }

        return { receta: 1, retiros: creados };
      });

      recetas += conteo.receta;
      retiros += conteo.retiros;
    } catch (error: unknown) {
      omitidos++;
      console.warn(
        `  · receta ${item.id} NO se pudo sembrar: ${(error as Error).message}`,
      );
    }
  }

  return { recetas, retiros, omitidos };
}

/**
 * Convierte una fecha ISO (`YYYY-MM-DD`) al `Date` que espera un `timestamptz`,
 * o `null`.
 */
function aFecha(iso: string | null): Date | null {
  return iso === null ? null : new Date(`${iso}T00:00:00Z`);
}

async function main(): Promise<void> {
  const hospitalesSincronizados = await seedHospitales();
  console.log(
    `hospital: ${hospitalesSincronizados} sincronizados, ${await contar(hospital)} en base.`,
  );

  const huerfanos = await purgarPermisosHuerfanos();
  if (huerfanos > 0) {
    console.log(`permiso: ${huerfanos} fuera del catalogo eliminados.`);
  }

  const permisos = await seedPermisos();
  console.log(
    `permiso: ${permisos} escritas, ${await contar(permiso)} en base.`,
  );

  const asignaciones = await seedPermisoRol();
  console.log(
    `permiso_rol: ${asignaciones} escritas, ${await contar(permisoRol)} en base.`,
  );

  const especialidades = await seedEspecialidades();
  console.log(
    `especialidad: ${especialidades} insertados, ${await contar(especialidad)} en base.`,
  );

  const condiciones = await seedCondiciones();
  console.log(
    `condicion: ${condiciones} insertados, ${await contar(condicion)} en base.`,
  );

  const principios = await seedPrincipiosActivos();
  console.log(
    `principio_activo: ${principios} insertados, ${await contar(principioActivo)} en base.`,
  );

  const excipientes = await seedExcipientes();
  console.log(
    `excipiente: ${excipientes} insertados, ${await contar(excipiente)} en base.`,
  );

  const farmacia = await seedFarmacia();
  console.log(
    `farmaco: ${farmacia.farmaco} insertados, ${await contar(farmaco)} en base.`,
  );
  console.log(
    `  · farmaco_pa: ${farmacia.farmacoPA} · farmaco_ex: ${farmacia.farmacoEX} · contraindicado_en: ${farmacia.contraindicadoEn} · contraindicado_con: ${farmacia.contraindicadoCon}`,
  );

  const consultorios = await seedConsultorios();
  console.log(
    `consultorio: ${consultorios} insertados, ${await contar(consultorio)} en base.`,
  );

  const usuarios = await seedUsuarios();
  const escritos =
    usuarios.persona +
    usuarios.usuario +
    usuarios.usuarioRol +
    usuarios.profesional +
    usuarios.subtipos +
    usuarios.especialidades;
  console.log(
    `usuario: ${escritos} filas nuevas (${usuarios.persona} persona, ${usuarios.usuario} usuario, ${usuarios.usuarioRol} usuario_rol, ${usuarios.profesional} profesional, ${usuarios.subtipos} subtipos, ${usuarios.especialidades} especialidades), ${await contar(usuario)} en base.`,
  );
  if (usuarios.omitidos > 0) {
    console.warn(
      `  · ${usuarios.omitidos} de ${USUARIOS_SEED.length} cuentas no se pudieron sembrar`,
    );
  }
  if (escritos > 0) {
    console.log(
      `  · password de los ${USUARIOS_SEED.length} usuarios de demostracion: ${PASSWORD_SEED}`,
    );
  }

  const pacientes = await seedPacientes();
  console.log(
    `paciente: ${pacientes.insertados} insertados/reactivados, ${pacientes.enBase} en base.`,
  );
  if (pacientes.cuentas > 0) {
    console.log(
      `  · ${pacientes.cuentas} cuentas de portal (rol ${ROLES.PACIENTE}) con password ${PASSWORD_SEED}`,
    );
  }

  // Lotes antes que recetas: la receta con retiro parcial descuenta el lote.
  const lotes = await seedLotes();
  console.log(`lote: ${lotes} insertados, ${await contar(lote)} en base.`);

  const recetas = await seedRecetas();
  console.log(
    `receta: ${recetas.recetas} insertadas, ${recetas.retiros} retiros, ${await contar(receta)} en base.`,
  );
  if (recetas.omitidos > 0) {
    console.warn(
      `  · ${recetas.omitidos} de ${RECETAS_SEED.length} recetas no se pudieron sembrar`,
    );
  }

  const actividad = await seedActividad();
  console.log(
    `actividad: ${actividad.turnos} turnos, ${actividad.visitas} visitas, ${actividad.recetas} recetas, ${actividad.estudios} estudios, ${actividad.adjuntos} adjuntos nuevos.`,
  );
  if (actividad.omitidos > 0) {
    console.warn(
      `  · ${actividad.omitidos} registros de actividad no se pudieron sembrar`,
    );
  }
}

main()
  .catch((error: unknown) => {
    console.error('Error al ejecutar el seed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
