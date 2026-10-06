import { and, eq, isNull, sql } from 'drizzle-orm';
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
  excipiente,
  farmaceuta,
  farmaco,
  farmacoEX,
  farmacoPA,
  hospital,
  medico,
  paciente,
  permiso,
  permisoRol,
  persona,
  principioActivo,
  profesional,
  rol,
  usuario,
  usuarioRol,
} from './schema/index.js';
import { CONDICIONES_SEED, ESPECIALIDADES_SEED } from './seeds/catalogo.js';
import { CONSULTORIOS_SEED } from './seeds/consultorios.js';
import {
  EXCIPIENTES_SEED,
  FARMACOS_SEED,
  PRINCIPIOS_ACTIVOS_SEED,
} from './seeds/farmacia.js';
import { ASIGNACIONES_ROL_SEED, PERMISOS_SEED } from './seeds/permisos.js';
import {
  PASSWORD_SEED,
  USUARIOS_SEED,
  type SubtipoProfesionalSeed,
  type UsuarioSeed,
} from './seeds/usuarios.js';
import { HOSPITALES_SEED } from './seed-data.js';

/**
 * Seeds de catalogo.
 *
 * Todo se inserta contra la constraint que hace de unicidad, asi que correrlo
 * dos veces no duplica ni revienta nada. El orden importa por las FK: primero
 * lo que no depende de nadie, despues las tablas puente, y al final lo que
 * necesita resolver ids generados (`permiso_rol` y `consultorio`).
 */

async function seedHospitales(): Promise<number> {
  const insertados = await db
    .insert(hospital)
    .values(HOSPITALES_SEED)
    .onConflictDoNothing()
    .returning({ nombre: hospital.nombre });
  return insertados.length;
}

async function seedPermisos(): Promise<number> {
  const insertados = await db
    .insert(permiso)
    .values(PERMISOS_SEED)
    .onConflictDoNothing()
    .returning({ nombre: permiso.nombre });
  return insertados.length;
}

/**
 * Asigna permisos a los roles que ya existen. El catalogo de roles vive en la
 * migracion `0002`/`0009`, asi que un rol faltante se reporta en vez de fallar:
 * el seed de datos no debe depender del de roles.
 */
async function seedPermisoRol(): Promise<number> {
  const [idsPermiso, rolesActivos] = await Promise.all([
    db.select({ id: permiso.id, nombre: permiso.nombre }).from(permiso),
    db
      .select({ id: rol.id, nombre: rol.nombre })
      .from(rol)
      .where(isNull(rol.fechaBaja)),
  ]);

  const porNombre = new Map(idsPermiso.map((p) => [p.nombre, p.id]));
  const insertados: Array<{ idPermiso: string; idRol: string }> = [];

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
      insertados.push({ idPermiso, idRol: filaRol.id });
    }
  }

  if (insertados.length === 0) {
    return 0;
  }

  const rows = await db
    .insert(permisoRol)
    .values(insertados)
    .onConflictDoNothing()
    .returning({ idPermiso: permisoRol.idPermiso });
  return rows.length;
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
  datos: { idRol: string; idHospital: string | null; passwordHash: string },
): Promise<ConteoUsuarios> {
  const conteo: ConteoUsuarios = {
    persona: 0,
    usuario: 0,
    usuarioRol: 0,
    profesional: 0,
    subtipos: 0,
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

  const [usuarioActual] = await tx
    .select({
      id: usuario.id,
      passwordHash: usuario.passwordHash,
      fechaBaja: usuario.fechaBaja,
    })
    .from(usuario)
    .where(eq(usuario.idPersona, idPersona));

  let idUsuario: string;

  if (!usuarioActual) {
    const [nuevo] = await tx
      .insert(usuario)
      .values({
        idPersona,
        passwordHash: datos.passwordHash,
        mustChangePassword: false,
      })
      .returning({ id: usuario.id });
    idUsuario = nuevo.id;
    conteo.usuario = 1;
  } else {
    idUsuario = usuarioActual.id;
    const alineado =
      !usuarioActual.fechaBaja &&
      (await passwordYaEsDelSeed(usuarioActual.passwordHash));
    if (!alineado) {
      await tx
        .update(usuario)
        .set({
          passwordHash: datos.passwordHash,
          mustChangePassword: false,
          fechaBaja: null,
        })
        .where(eq(usuario.id, usuarioActual.id));
      conteo.usuario = 1;
    }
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

  const asignaciones = await tx
    .select({ id: usuarioRol.id, fechaBaja: usuarioRol.fechaBaja })
    .from(usuarioRol)
    .where(
      and(
        eq(usuarioRol.idUsuario, idUsuario),
        eq(usuarioRol.idRol, datos.idRol),
        datos.idHospital === null
          ? isNull(usuarioRol.idHospital)
          : eq(usuarioRol.idHospital, datos.idHospital),
      ),
    );

  if (!asignaciones.some((fila) => fila.fechaBaja === null)) {
    const [dadaDeBaja] = asignaciones;
    if (dadaDeBaja) {
      await tx
        .update(usuarioRol)
        .set({ fechaBaja: null, fechaActualizacion: new Date() })
        .where(eq(usuarioRol.id, dadaDeBaja.id));
    } else {
      await tx.insert(usuarioRol).values({
        idUsuario,
        idRol: datos.idRol,
        idHospital: datos.idHospital,
      });
    }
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
async function seedUsuarios(): Promise<ResumenUsuarios> {
  const [rolesActivos, idsHospital] = await Promise.all([
    db
      .select({ id: rol.id, nombre: rol.nombre })
      .from(rol)
      .where(isNull(rol.fechaBaja)),
    db.select({ id: hospital.id, nombre: hospital.nombre }).from(hospital),
  ]);

  const idRolPorNombre = new Map(rolesActivos.map((r) => [r.nombre, r.id]));
  const idHospitalPorNombre = new Map(idsHospital.map((h) => [h.nombre, h.id]));

  // Las ocho cuentas comparten password, as que alcanza con hashear una vez.
  const passwordHash = await argon2PasswordHasher.hash(PASSWORD_SEED);

  const total: ResumenUsuarios = {
    persona: 0,
    usuario: 0,
    usuarioRol: 0,
    profesional: 0,
    subtipos: 0,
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
        alinearUsuarioSemilla(tx, item, { idRol, idHospital, passwordHash }),
      );
      total.persona += conteo.persona;
      total.usuario += conteo.usuario;
      total.usuarioRol += conteo.usuarioRol;
      total.profesional += conteo.profesional;
      total.subtipos += conteo.subtipos;
    } catch (error: unknown) {
      total.omitidos++;
      console.warn(
        `  · ${item.email} NO se pudo sembrar (${item.rol}): ${(error as Error).message}`,
      );
    }
  }

  return total;
}

async function main(): Promise<void> {
  const insertadosHospitales = await seedHospitales();
  console.log(
    `hospital: ${insertadosHospitales} insertados, ${await contar(hospital)} en base.`,
  );

  const permisos = await seedPermisos();
  console.log(
    `permiso: ${permisos} insertados, ${await contar(permiso)} en base.`,
  );

  const asignaciones = await seedPermisoRol();
  console.log(
    `permiso_rol: ${asignaciones} insertados, ${await contar(permisoRol)} en base.`,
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
    usuarios.subtipos;
  console.log(
    `usuario: ${escritos} filas nuevas (${usuarios.persona} persona, ${usuarios.usuario} usuario, ${usuarios.usuarioRol} usuario_rol, ${usuarios.profesional} profesional, ${usuarios.subtipos} subtipos), ${await contar(usuario)} en base.`,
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
}

main()
  .catch((error: unknown) => {
    console.error('Error al ejecutar el seed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
