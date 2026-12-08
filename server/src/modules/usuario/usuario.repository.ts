import {
  and,
  asc,
  eq,
  ilike,
  inArray,
  isNull,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  enfermero,
  farmaceuta,
  hospital,
  medico,
  medicoEspecialidad,
  persona,
  rol,
  usuario,
  usuarioRol,
} from '../../db/schema/index.js';
import { ordenar, ordenarTexto, type DireccionOrden } from '../../lib/orden.js';
import type { SubtipoProfesional } from '../profesional/profesional.repository.js';

export type CreateUsuarioInput = {
  personaId: string;
  passwordHash: string;
};

export type UsuarioCreado = {
  id: string;
  personaId: string;
};

export type UsuarioConCredenciales = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento: number | null;
  passwordHash: string;
  fechaBaja: Date | null;
};

export type UsuarioActivo = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento: number | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  fechaNacimiento: string | null;
  mustChangePassword: boolean;
};

/** Datos de cuenta que necesita el detalle, incluso para usuarios inactivos. */
export type UsuarioCuenta = UsuarioActivo & {
  telefono: string | null;
  domicilio: string | null;
  fechaAlta: Date;
  fechaBaja: Date | null;
};

/** Usuario de la persona, con baja o sin ella: se usa al detectar el DNI. */
export type UsuarioPorPersona = {
  id: string;
  fechaBaja: Date | null;
  nombre: string;
  apellido: string;
};

export type AsignacionListado = {
  id: string;
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
  hospitalNombre: string | null;
  fechaAlta: Date;
  fechaBaja: Date | null;
};

export type UsuarioListado = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento: number | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  fechaNacimiento: string | null;
  fechaBaja: Date | null;
  roles: string[];
  asignaciones: AsignacionListado[];
  hospitales: { id: string; nombre: string }[];
  /** Subtipo profesional registrado de la persona, o `null` si no es profesional. */
  tipo: SubtipoProfesional | null;
  /** Especialidades activas del profesional (solo medicos pueden tenerlas). */
  especialidadIds: string[];
};

export type ListarUsuariosInput = {
  /** `null`/ausente = todos los usuarios (solo SUPER_ADMIN global). */
  idHospital?: string | null;
  q?: string;
  rol?: string;
  estado?: 'activos' | 'bajas' | 'todos';
  /** Columna de ordenamiento; ausente = orden histórico por persona. */
  orden?: string;
  direccion?: DireccionOrden;
  /**
   * Hospital con el que se calculan las columnas `roles`/`hospitales` al
   * ordenar. Para actores no globales la vista solo muestra su hospital activo.
   */
  idHospitalAlcance?: string | null;
  pagina: number;
  porPagina: number;
};

export interface UsuarioRepository {
  crear(input: CreateUsuarioInput): Promise<UsuarioCreado>;
  buscarPorEmailConCredenciales(
    email: string,
  ): Promise<UsuarioConCredenciales | undefined>;
  buscarActivoPorId(id: string): Promise<UsuarioActivo | undefined>;
  /** Incluye usuarios dados de baja: el detalle conserva su historial. */
  buscarPorId(id: string): Promise<UsuarioCuenta | undefined>;
  /** Usuario (activo o dado de baja) de una persona; `persona.id` es unico. */
  buscarPorPersona(idPersona: string): Promise<UsuarioPorPersona | undefined>;
  buscarPasswordHashPorId(id: string): Promise<string | undefined>;
  listar(input: ListarUsuariosInput): Promise<{
    items: UsuarioListado[];
    total: number;
    pagina: number;
    porPagina: number;
    totalPaginas: number;
  }>;
  /** Compatibilidad con consumidores previos: delega en `listar`. */
  listarPorHospital(
    idHospital: string,
    query: {
      q?: string;
      rol?: string;
      estado?: 'activos' | 'bajas' | 'todos';
      pagina: number;
      porPagina: number;
    },
  ): Promise<{
    items: UsuarioListado[];
    total: number;
    pagina: number;
    porPagina: number;
    totalPaginas: number;
  }>;
  actualizarPasswordHash(id: string, passwordHash: string): Promise<void>;
  /**
   * Reset por admin: cambia el hash y vuelve a exigir el cambio en el primer
   * ingreso (`must_change_password = true`).
   */
  resetearPassword(id: string, passwordHash: string): Promise<void>;
  darDeBaja(id: string): Promise<void>;
  reactivar(id: string): Promise<void>;
}

/**
 * Roles activos del usuario como texto ordenable. La subconsulta correlacionada
 * permite ordenar en la base sin multiplicar filas del listado. `idHospitalAlcance`
 * replica el recorte que el service aplica a la respuesta para actores no globales.
 */
function subconsultaRoles(idHospitalAlcance?: string | null): SQL {
  return sql`(
    SELECT string_agg(DISTINCT r.nombre, ', ' ORDER BY r.nombre)
    FROM usuario_rol ur
    INNER JOIN rol r ON r.id = ur.id_rol
    WHERE ur.id_usuario = ${usuario.id}
      AND ur.fecha_baja IS NULL
      AND r.fecha_baja IS NULL
      ${idHospitalAlcance ? sql`AND ur.id_hospital = ${idHospitalAlcance}` : sql``}
  )`;
}

/** Hospitales activos del usuario como texto ordenable (mismo criterio que roles). */
function subconsultaHospitales(idHospitalAlcance?: string | null): SQL {
  return sql`(
    SELECT string_agg(DISTINCT h.nombre, ', ' ORDER BY h.nombre)
    FROM usuario_rol ur
    INNER JOIN hospital h ON h.id = ur.id_hospital
    WHERE ur.id_usuario = ${usuario.id}
      AND ur.fecha_baja IS NULL
      AND h.fecha_baja IS NULL
      ${idHospitalAlcance ? sql`AND ur.id_hospital = ${idHospitalAlcance}` : sql``}
  )`;
}

function ordenListadoUsuario(
  orden: string,
  direccion: DireccionOrden | undefined,
  idHospitalAlcance?: string | null,
): SQL[] {
  const desempate = ordenar(usuario.id, 'asc');

  switch (orden) {
    case 'documento':
      return [ordenar(persona.numeroDocumento, direccion), desempate];
    case 'email':
      return [ordenarTexto(persona.email, direccion), desempate];
    case 'estado':
      return [
        ordenar(
          sql`case when ${usuario.fechaBaja} is null then 0 else 1 end`,
          direccion,
        ),
        desempate,
      ];
    case 'roles':
      return [
        ordenarTexto(subconsultaRoles(idHospitalAlcance), direccion),
        desempate,
      ];
    case 'hospitales':
      return [
        ordenarTexto(subconsultaHospitales(idHospitalAlcance), direccion),
        desempate,
      ];
    case 'apellido':
      return [
        ordenarTexto(persona.apellido, direccion),
        ordenarTexto(persona.nombre, direccion),
        desempate,
      ];
    case 'nombre':
      return [
        ordenarTexto(persona.nombre, direccion),
        ordenarTexto(persona.apellido, direccion),
        desempate,
      ];
    default:
      return [
        ordenarTexto(persona.apellido, direccion),
        ordenarTexto(persona.nombre, direccion),
        desempate,
      ];
  }
}

export function createUsuarioRepository(executor: Executor): UsuarioRepository {
  async function enriquecerProfesionales(items: UsuarioListado[]) {
    if (items.length === 0) {
      return;
    }

    const personaIds = items.map((item) => item.personaId);
    const [medicos, enfermeros, farmaceutas, especialidades] =
      await Promise.all([
        executor
          .select({ idPersona: medico.idPersona })
          .from(medico)
          .where(
            and(
              inArray(medico.idPersona, personaIds),
              isNull(medico.fechaBaja),
            ),
          ),
        executor
          .select({ idPersona: enfermero.idPersona })
          .from(enfermero)
          .where(
            and(
              inArray(enfermero.idPersona, personaIds),
              isNull(enfermero.fechaBaja),
            ),
          ),
        executor
          .select({ idPersona: farmaceuta.idPersona })
          .from(farmaceuta)
          .where(
            and(
              inArray(farmaceuta.idPersona, personaIds),
              isNull(farmaceuta.fechaBaja),
            ),
          ),
        executor
          .select({
            idPersona: medicoEspecialidad.idPersona,
            idEspecialidad: medicoEspecialidad.idEspecialidad,
          })
          .from(medicoEspecialidad)
          .where(
            and(
              inArray(medicoEspecialidad.idPersona, personaIds),
              isNull(medicoEspecialidad.fechaBaja),
            ),
          ),
      ]);

    const tipoPorPersona = new Map<string, SubtipoProfesional>();
    for (const fila of farmaceutas) {
      tipoPorPersona.set(fila.idPersona, 'farmaceuta');
    }
    for (const fila of enfermeros) {
      tipoPorPersona.set(fila.idPersona, 'enfermero');
    }
    for (const fila of medicos) {
      tipoPorPersona.set(fila.idPersona, 'medico');
    }

    const especialidadesPorPersona = new Map<string, string[]>();
    for (const fila of especialidades) {
      const actual = especialidadesPorPersona.get(fila.idPersona) ?? [];
      actual.push(fila.idEspecialidad);
      especialidadesPorPersona.set(fila.idPersona, actual);
    }

    for (const item of items) {
      item.tipo = tipoPorPersona.get(item.personaId) ?? null;
      item.especialidadIds = especialidadesPorPersona.get(item.personaId) ?? [];
    }
  }

  async function cargarAsignaciones(items: UsuarioListado[]) {
    if (items.length === 0) {
      return;
    }

    const ids = items.map((item) => item.id);
    const filas = await executor
      .select({
        id: usuarioRol.id,
        idUsuario: usuarioRol.idUsuario,
        idRol: usuarioRol.idRol,
        rolNombre: rol.nombre,
        idHospital: usuarioRol.idHospital,
        hospitalNombre: hospital.nombre,
        fechaAlta: usuarioRol.fechaAlta,
        fechaBaja: usuarioRol.fechaBaja,
      })
      .from(usuarioRol)
      .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
      .leftJoin(hospital, eq(usuarioRol.idHospital, hospital.id))
      .where(
        and(
          inArray(usuarioRol.idUsuario, ids),
          isNull(usuarioRol.fechaBaja),
          isNull(rol.fechaBaja),
        ),
      )
      .orderBy(asc(usuarioRol.fechaAlta));

    const porUsuario = new Map<string, UsuarioListado>();
    for (const item of items) {
      porUsuario.set(item.id, item);
    }

    for (const fila of filas) {
      const item = porUsuario.get(fila.idUsuario);
      if (!item) continue;

      item.asignaciones.push({
        id: fila.id,
        idRol: fila.idRol,
        rolNombre: fila.rolNombre,
        idHospital: fila.idHospital,
        hospitalNombre: fila.hospitalNombre,
        fechaAlta: fila.fechaAlta,
        fechaBaja: fila.fechaBaja,
      });
      if (!item.roles.includes(fila.rolNombre)) {
        item.roles.push(fila.rolNombre);
      }
      if (
        fila.idHospital &&
        fila.hospitalNombre &&
        !item.hospitales.some((h) => h.id === fila.idHospital)
      ) {
        item.hospitales.push({
          id: fila.idHospital,
          nombre: fila.hospitalNombre,
        });
      }
    }
  }

  const repo: UsuarioRepository = {
    async crear({ personaId, passwordHash }) {
      const [row] = await executor
        .insert(usuario)
        .values({ idPersona: personaId, passwordHash })
        .returning({ id: usuario.id, personaId: usuario.idPersona });
      return row;
    },

    async buscarPorEmailConCredenciales(email) {
      const [row] = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          passwordHash: usuario.passwordHash,
          fechaBaja: usuario.fechaBaja,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
          numeroDocumento: persona.numeroDocumento,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(sql`lower(${persona.email}) = ${email.toLowerCase()}`)
        .limit(1);
      return row;
    },

    async buscarActivoPorId(id) {
      const [row] = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
          numeroDocumento: persona.numeroDocumento,
          sexo: persona.sexo,
          fechaNacimiento: persona.fechaNacimiento,
          mustChangePassword: usuario.mustChangePassword,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(and(eq(usuario.id, id), isNull(usuario.fechaBaja)))
        .limit(1);
      return row;
    },

    async buscarPorId(id) {
      const [row] = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
          numeroDocumento: persona.numeroDocumento,
          sexo: persona.sexo,
          fechaNacimiento: persona.fechaNacimiento,
          telefono: persona.telefono,
          domicilio: persona.domicilio,
          mustChangePassword: usuario.mustChangePassword,
          fechaAlta: usuario.fechaAlta,
          fechaBaja: usuario.fechaBaja,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(eq(usuario.id, id))
        .limit(1);
      return row;
    },

    async buscarPorPersona(idPersona) {
      const [row] = await executor
        .select({
          id: usuario.id,
          fechaBaja: usuario.fechaBaja,
          nombre: persona.nombre,
          apellido: persona.apellido,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(eq(usuario.idPersona, idPersona))
        .limit(1);
      return row;
    },

    async buscarPasswordHashPorId(id) {
      const [row] = await executor
        .select({ passwordHash: usuario.passwordHash })
        .from(usuario)
        .where(eq(usuario.id, id))
        .limit(1);
      return row?.passwordHash;
    },

    async listar(input) {
      const {
        idHospital,
        q,
        rol: rolFiltro,
        estado = 'activos',
        orden,
        direccion,
        idHospitalAlcance,
        pagina,
        porPagina,
      } = input;

      const condiciones: SQL[] = [];

      if (estado === 'activos') {
        condiciones.push(isNull(usuario.fechaBaja));
      } else if (estado === 'bajas') {
        condiciones.push(sql`${usuario.fechaBaja} IS NOT NULL`);
      }

      if (q) {
        const patron = `%${q}%`;
        condiciones.push(
          or(
            ilike(persona.nombre, patron),
            ilike(persona.apellido, patron),
            ilike(persona.email, patron),
            sql`CAST(${persona.numeroDocumento} AS text) ILIKE ${patron}`,
          )!,
        );
      }

      // El filtro de hospital y de rol apunta a la MISMA asignacion activa:
      // "medicos del hospital A" no debe matchear un medico de A y un
      // recepcionista de B.
      if (idHospital || rolFiltro) {
        condiciones.push(sql`EXISTS (
          SELECT 1
          FROM usuario_rol ur
          INNER JOIN rol r ON r.id = ur.id_rol
          WHERE ur.id_usuario = ${usuario.id}
            AND ur.fecha_baja IS NULL
            AND r.fecha_baja IS NULL
            ${idHospital ? sql`AND ur.id_hospital = ${idHospital}` : sql``}
            ${rolFiltro ? sql`AND r.nombre = ${rolFiltro}` : sql``}
        )`);
      }

      const where = condiciones.length > 0 ? and(...condiciones) : undefined;

      const ordenamientos = orden
        ? ordenListadoUsuario(orden, direccion, idHospitalAlcance)
        : [
            ordenarTexto(persona.apellido, 'asc'),
            ordenarTexto(persona.nombre, 'asc'),
            asc(usuario.id),
          ];

      const [totalRow] = await executor
        .select({ count: sql<number>`count(*)` })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(where);
      const total = Number(totalRow?.count ?? 0);

      const filas = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
          numeroDocumento: persona.numeroDocumento,
          sexo: persona.sexo,
          fechaNacimiento: persona.fechaNacimiento,
          fechaBaja: usuario.fechaBaja,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(where)
        .orderBy(...ordenamientos)
        .limit(porPagina)
        .offset((pagina - 1) * porPagina);

      const items: UsuarioListado[] = filas.map((fila) => ({
        ...fila,
        roles: [],
        asignaciones: [],
        hospitales: [],
        tipo: null,
        especialidadIds: [],
      }));

      await cargarAsignaciones(items);
      await enriquecerProfesionales(items);

      return {
        items,
        total,
        pagina,
        porPagina,
        totalPaginas: Math.ceil(total / porPagina),
      };
    },

    async listarPorHospital(idHospital, query) {
      return repo.listar({ ...query, idHospital });
    },

    async actualizarPasswordHash(id, passwordHash) {
      // El hash solo cambia por `PATCH /auth/password`, asi que este es el
      // unico lugar donde el recordatorio se apaga.
      await executor
        .update(usuario)
        .set({
          passwordHash,
          mustChangePassword: false,
          fechaActualizacion: new Date(),
        })
        .where(eq(usuario.id, id));
    },

    async resetearPassword(id, passwordHash) {
      // Reset del admin: la temporal vuelve a marcar el cambio obligatorio.
      await executor
        .update(usuario)
        .set({
          passwordHash,
          mustChangePassword: true,
          fechaActualizacion: new Date(),
        })
        .where(eq(usuario.id, id));
    },

    async darDeBaja(id) {
      await executor
        .update(usuario)
        .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
        .where(eq(usuario.id, id));
    },

    async reactivar(id) {
      await executor
        .update(usuario)
        .set({ fechaBaja: null, fechaActualizacion: new Date() })
        .where(eq(usuario.id, id));
    },
  };

  return repo;
}
