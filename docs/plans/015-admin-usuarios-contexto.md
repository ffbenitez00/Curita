# Módulo de Usuarios y contexto rol/hospital

> **For agentic workers:** pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla. No hacer `git add` ni `git commit` salvo pedido explícito.

**Goal:** separar la administración de **cuentas de usuario, roles de seguridad y autorizaciones por hospital** de la gestión de perfiles asistenciales, y reemplazar el selector de vista actual por un **contexto rol/hospital siempre visible**, con persistencia, validación en backend y cambio transaccional de caché.

**Architecture:** `usuario_rol` sigue siendo la única tabla de autorizaciones de seguridad. Se le agregan columnas de auditoría (`id_asignado_por`, `id_revocado_por`) y una validación de alcance en base de datos. El backend resuelve el alcance real desde `X-Rol-Activo`; el frontend solo muestra y solicita opciones, nunca concede permisos. La UI de Usuarios consume endpoints globales o por hospital según el contexto activo. El contexto seleccionado se persiste y se revalida contra `GET /auth/me` antes de cambiar.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest + supertest, React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencias:** `docs/plans/008-gestion-usuarios.md`, `docs/plans/009-rbac-permisos.md`, `docs/plans/012-dashboard-rol-activo.md`.

**Referencia de formato:** `docs/plans/014-turnos-recepcion.md`.

**Nota de ejecución:** sin commits (working tree). No ejecutar `git add` / `git commit`.

**Estado:** implementado en `server` y `client`. Los checkboxes de los bloques 1–11 reflejan el estado real; las diferencias con el plan original se documentan en [Desvíos de implementación](#desvíos-de-implementación) y en el [Reporte final](#8-reporte-final).

---

## 1. Punto de partida y problema

| Pieza | Estado actual | Problema |
| --- | --- | --- |
| `usuario_rol` | `id_hospital` nullable, baja lógica, único parcial `NULLS NOT DISTINCT` | No registra quién asigna/revoca. No valida en DB que `SUPER_ADMIN` sea global y el resto hospitalario. |
| `usuario.service` | Listado y operaciones atadas a un hospital obligatorio | No hay listado global para `SUPER_ADMIN`; `HOSPITAL_ADMIN` no tiene alcance explícito por asignación. |
| `usuario.schemas` | `ROLES_ASIGNABLES` excluye `SUPER_ADMIN`; el alta profesional pide matrícula | Mezcla cuenta con perfil profesional y no permite asignar `SUPER_ADMIN`. |
| `Profesionales.tsx` | Lista usuarios, crea cuentas, asigna roles y especialidades | Duplica la futura administración de usuarios. |
| `VistaContext` | Inicializa en `vistas[0]`, no valida contra el server, no maneja error | No cumple selección obligatoria, recuperación de contexto ni conservación ante error. |
| `VistaSelector` | Dos dropdowns enlazados; se oculta con una sola vista | El requerimiento pide card no interactiva para una asignación y dropdown para varias, siempre visible. |
| Seed de permisos | `HOSPITAL_ADMIN` tiene `usuarios.dar_de_baja` | Debe quedar solo en `SUPER_ADMIN`. |

**Decisión de alcance profesional:** el alta de cuenta crea **Persona + Usuario**, sin matrícula, especialidades ni subtipo profesional. Asignar `MEDICO`, `ENFERMERO` o `FARMACEUTA` como rol de seguridad **no** crea ni modifica el perfil profesional. La página `Profesionales` queda como directorio de perfiles y especialidades; el alta profesional no forma parte de este plan (el endpoint existente se conserva).

---

## 2. Reglas de negocio

### 2.1 Roles y alcance

| Rol | Alcance | Puede asignarlo / revocarlo |
| --- | --- | --- |
| `SUPER_ADMIN` | Global, `id_hospital = NULL` | Solo `SUPER_ADMIN` en contexto global |
| `HOSPITAL_ADMIN` | Hospitalario, `id_hospital` obligatorio | Solo `SUPER_ADMIN` en contexto global |
| `MEDICO`, `ENFERMERO`, `FARMACEUTA`, `RECEPCIONISTA`, `AUDITOR` | Hospitalario | `SUPER_ADMIN` global en cualquier hospital; `HOSPITAL_ADMIN` solo en su hospital |
| `PACIENTE` | Global | Sólo `SUPER_ADMIN` global (plan 017); se conserva el alta pública |

- `ADMIN_HOSPITAL` en documentos equivale a `HOSPITAL_ADMIN`. En UI se muestra **“Administrador de hospital”**.
- Un usuario puede tener varias asignaciones: el mismo rol en hospitales distintos, roles distintos en el mismo hospital, o un rol global + roles hospitalarios.
- La existencia de una asignación activa es la que otorga la vista. No se infiere por perfil profesional, turnos ni consultorios.
- El contexto activo (`X-Rol-Activo`) es `${idRol}:${idHospital|global}`. El backend valida que esa asignación exista, esté activa y corresponda al usuario autenticado.

### 2.2 Matriz de operaciones

| Operación | `SUPER_ADMIN` global | `HOSPITAL_ADMIN` (hospital A) | `AUDITOR` |
| --- | --- | --- | --- |
| Listar usuarios | Todos, o filtrados por hospital | Solo usuarios con asignación activa en A | Solo lectura, alcance de su contexto |
| Ver detalle | Cualquiera | Solo usuarios con asignación activa en A | Solo lectura, alcance de su contexto |
| Crear cuenta | Sí, con rol inicial opcional | Sí, obligatorio un rol no administrativo en A | No |
| Editar datos de cuenta | Sí | Sí, solo usuarios de A | No |
| Asignar/revocar roles | Cualquiera | Solo roles no administrativos ni globales, y solo en A | No |
| Habilitar/deshabilitar cuenta | Sí | **No** | No |
| Restablecer contraseña | Sí | Sí, solo usuarios de A | No |

Reglas duras:

1. `SUPER_ADMIN` no puede tener `id_hospital`.
2. Todo rol distinto de `SUPER_ADMIN` y `PACIENTE` debe tener `id_hospital` activo.
3. `HOSPITAL_ADMIN` no puede asignar ni revocar roles globales (`SUPER_ADMIN`, `PACIENTE`) ni `HOSPITAL_ADMIN`.
4. `HOSPITAL_ADMIN` no puede operar sobre asignaciones de otro hospital.
5. Solo `SUPER_ADMIN` puede habilitar/deshabilitar cuentas.
6. No se permite que un actor se quite su última asignación activa.
7. Asignar/revocar roles no modifica `persona`, `profesional`, `medico`, `enfermero` ni `farmaceuta`. Excepción: asignar `PACIENTE` asegura o reactiva la fila de `paciente`; revocarlo no la modifica (plan 017).
8. Duplicar una asignación activa devuelve `409 ROL_YA_ASIGNADO`.
9. Una cuenta deshabilitada (`usuario.fecha_baja != NULL`) no puede iniciar sesión; sus asignaciones no se borran.
10. Toda validación se repite en el backend aunque la UI oculte la opción.

---

## 3. Modelo de datos

### 3.1 Cambios en `usuario_rol`

Agregar a `server/src/db/schema/usuario_rol.ts`:

```ts
idAsignadoPor: uuid('id_asignado_por').references(() => usuario.id, {
  onDelete: 'set null',
}),
idRevocadoPor: uuid('id_revocado_por').references(() => usuario.id, {
  onDelete: 'set null',
}),
```

Semántica:

| Columna | Uso |
| --- | --- |
| `fecha_alta` | Fecha de asignación original |
| `fecha_baja` | Fecha de revocación; `NULL` = activa |
| `id_asignado_por` | Usuario que asignó o reactivó la asignación |
| `id_revocado_por` | Usuario que revocó la asignación |

No se agrega `activo`: el estado se deriva de `fecha_baja`.

### 3.2 Migración

1. Editar el schema.
2. Ejecutar `npm run db:generate`.
3. Revisar la migración generada (será la siguiente a `0012`; no editar migraciones ya aplicadas).
4. Agregar a mano en la migración, antes de terminar:

```sql
ALTER TABLE usuario_rol
  ADD COLUMN id_asignado_por uuid,
  ADD COLUMN id_revocado_por uuid;

ALTER TABLE usuario_rol
  ADD CONSTRAINT usuario_rol_id_asignado_por_usuario_id_fk
    FOREIGN KEY (id_asignado_por) REFERENCES usuario(id) ON DELETE SET NULL,
  ADD CONSTRAINT usuario_rol_id_revocado_por_usuario_id_fk
    FOREIGN KEY (id_revocado_por) REFERENCES usuario(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION validar_usuario_rol_alcance()
RETURNS trigger AS $$
DECLARE
  nombre_rol text;
BEGIN
  IF NEW.fecha_baja IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT nombre INTO nombre_rol FROM rol WHERE id = NEW.id_rol;
  IF nombre_rol IS NULL THEN
    RAISE EXCEPTION 'Rol inexistente: %', NEW.id_rol;
  END IF;

  IF nombre_rol IN ('SUPER_ADMIN', 'PACIENTE') THEN
    IF NEW.id_hospital IS NOT NULL THEN
      RAISE EXCEPTION 'El rol % debe ser global', nombre_rol;
    END IF;
  ELSE
    IF NEW.id_hospital IS NULL THEN
      RAISE EXCEPTION 'El rol % requiere hospital', nombre_rol;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER usuario_rol_alcance_trg
BEFORE INSERT OR UPDATE OF id_rol, id_hospital, fecha_baja
ON usuario_rol
FOR EACH ROW
EXECUTE FUNCTION validar_usuario_rol_alcance();
```

5. Antes de aplicar, verificar datos existentes inválidos:

```sql
SELECT ur.id, r.nombre, ur.id_hospital
FROM usuario_rol ur
JOIN rol r ON r.id = ur.id_rol
WHERE ur.fecha_baja IS NULL
  AND (
    (r.nombre IN ('SUPER_ADMIN','PACIENTE') AND ur.id_hospital IS NOT NULL)
    OR (r.nombre NOT IN ('SUPER_ADMIN','PACIENTE') AND ur.id_hospital IS NULL)
  );
```

Si devuelve filas, corregirlas antes de crear el trigger.
6. `npm run db:migrate`.
7. Actualizar la documentación de referencia en `docs/models/` (`usuario_rol` y `mer.sql`) para que refleje las dos columnas y FKs.

### 3.3 Índice único

Se conserva `usuario_rol_asignacion_activa_idx` con `NULLS NOT DISTINCT`. El service traduce la violación a `409 ROL_YA_ASIGNADO`; no se elimina el índice ni se reemplaza por una validación solo en aplicación.

---

## 4. Backend

### 4.1 Dependencias y middleware

Archivo: `server/src/modules/usuario/usuario.dependencies.ts`

- `usuarioRequireActor`: `createRequireActor` con roles `[SUPER_ADMIN, HOSPITAL_ADMIN]`, `hospitalIdQuery: 'hospitalId'`, `hospitalIdBody: 'hospitalId'`, `permitirAlcanceGlobal: true`, `hospitalIdOpcional: true`.
  - Si viene `hospitalId`, el actor queda en ese hospital.
  - Si no viene, `SUPER_ADMIN` queda global (`idHospitalActivo = null`) y `HOSPITAL_ADMIN` cae en su hospital.
- `usuarioRequireSuperAdminGlobal`: `createRequireActor` con `{ rolGlobal: [SUPER_ADMIN] }`. No acepta hospital: exige contexto global. Se usa solo en baja/reactivación.

Archivo: `server/src/app.ts`

- Inyectar `usuarioRequireSuperAdminGlobal` como dependencia opcional de `createUsuarioRouter`.
- Mantener el default de producción y permitir override en tests.

Archivo: `server/src/modules/usuario/usuario.routes.ts`

| Método y ruta | Middleware | Permiso |
| --- | --- | --- |
| `GET /usuarios` | `authenticate`, `usuarioRequireActor` | `usuarios.ver` |
| `GET /usuarios/:id` | `authenticate`, `usuarioRequireActor` | `usuarios.ver` |
| `POST /usuarios` | `authenticate`, `usuarioRequireActor` | `usuarios.crear` |
| `PATCH /usuarios/:id` | `authenticate`, `usuarioRequireActor` | `usuarios.editar` |
| `POST /usuarios/:id/roles` | `authenticate`, `usuarioRequireActor` | `usuarios.gestionar_roles` |
| `DELETE /usuarios/:id/roles/:idAsignacion` | `authenticate`, `usuarioRequireActor` | `usuarios.gestionar_roles` |
| `POST /usuarios/:id/reset-password` | `authenticate`, `usuarioRequireActor` | `usuarios.editar` |
| `POST /usuarios/:id/baja` | `authenticate`, `usuarioRequireSuperAdminGlobal` | `usuarios.dar_de_baja` |
| `POST /usuarios/:id/reactivar` | `authenticate`, `usuarioRequireSuperAdminGlobal` | `usuarios.dar_de_baja` |

### 4.2 Schemas

Archivo: `server/src/modules/usuario/usuario.schemas.ts`

- `ROLES_ASIGNABLES`: `[SUPER_ADMIN, HOSPITAL_ADMIN, MEDICO, ENFERMERO, FARMACEUTA, RECEPCIONISTA, AUDITOR, PACIENTE]`. `PACIENTE` es global y sólo lo puede asignar un `SUPER_ADMIN` global (plan 017).
- `ROLES_ADMINISTRATIVOS = [SUPER_ADMIN, HOSPITAL_ADMIN]`.
- `ROLES_GLOBALES = [SUPER_ADMIN, PACIENTE]`.
- `listarUsuariosQuerySchema`:
  - `hospitalId: z.uuid().optional()`
  - `q`, `estado`, `rol`, `pagina`, `porPagina` como hoy.
- `crearUsuarioBodySchema`:
  - Datos de persona: `nombre`, `apellido`, `numeroDocumento`, `fechaNacimiento?`, `sexo`, `telefono?`, `email`, `domicilio?`.
  - Acceso: `password`, `passwordConfirmacion` con la misma validación actual.
  - `reutilizarPersona?: boolean`.
  - `rolInicial?: { rol: z.enum(ROLES_ASIGNABLES), idHospital?: z.uuid().nullable() }`.
  - **Sin** `matriculas`, `especialidades`, `tipoProfesional`.
- `actualizarUsuarioBodySchema`: solo datos editables de persona; no roles, no DNI, no fecha de nacimiento, no sexo, no matrícula.
- `asignarRolBodySchema`: `{ rol: z.enum(ROLES_ASIGNABLES), idHospital?: z.uuid().nullable() }`.
- `usuarioRolParamsSchema`: `{ id: z.uuid(), idAsignacion: z.uuid() }`.
- Mantener `resetPasswordUsuarioBodySchema` y `usuarioIdParamsSchema`.

### 4.3 Repositorio

Archivo: `server/src/modules/usuario/usuario.repository.ts`

Reemplazar el listado atado a hospital por un listado con alcance opcional:

```ts
type ListarUsuariosInput = {
  idHospital?: string | null; // null/undefined = todos
  q?: string;
  rol?: string;
  estado: 'activos' | 'bajas' | 'todos';
  pagina: number;
  porPagina: number;
};
```

Consultas:

- `listar(input)`: paginar usuarios distintos.
  - Filtro de estado sobre `usuario.fecha_baja`.
  - Búsqueda `ILIKE` sobre `persona.nombre`, `persona.apellido`, `persona.email` y `CAST(persona.numero_documento AS text)`.
  - Si `idHospital`, `EXISTS` asignación activa en ese hospital.
  - Si `rol`, `EXISTS` asignación activa con ese rol. Si hay ambos filtros, la **misma** asignación debe cumplir hospital y rol.
  - Orden: `apellido, nombre, id`.
  - Total con `count(distinct usuario.id)`.
- `listarAsignacionesDeUsuarios(ids)`: devuelve asignaciones activas con `id`, `idRol`, `rolNombre`, `idHospital`, `hospitalNombre`, `fechaAlta`.
- `buscarPorId(id)`: incluye usuarios activos e inactivos, con `telefono`, `domicilio`, `fechaAlta`, `fechaBaja`, `mustChangePassword`.
- Mantener `buscarActivoPorId`, `buscarPorEmailConCredenciales`, `buscarPorPersona`, `crear`, `actualizarPersona`, etc.
- Quitar del listado la dependencia obligatoria de `hospitalId`.

Archivo: `server/src/modules/usuario/usuarioRol.repository.ts`

Agregar:

- `listarTodasPorUsuario(idUsuario)`: activas e históricas, con:
  - `rolNombre`
  - `hospitalNombre`
  - `fechaAlta`, `fechaBaja`
  - `asignadoPor: { id, nombre, apellido } | null`
  - `revocadoPor: { id, nombre, apellido } | null`
- `buscarAsignacionActiva(idUsuario, idRol, idHospital)`.
- `buscarAsignacionPorId(idAsignacion)`.
- `crearAsignacion({ idUsuario, idRol, idHospital, idAsignadoPor })`.
- `revocarAsignacion(idAsignacion, idRevocadoPor)`.
- `contarAsignacionesActivas(idUsuario)`.
- En reactivación de una asignación dada de baja, setear `fechaBaja = null`, `idRevocadoPor = null`, `idAsignadoPor = actor`.

### 4.4 Service

Archivo: `server/src/modules/usuario/usuario.service.ts`

Helpers internos:

```ts
esSuperAdminGlobal(actor): boolean
rolEsAdministrativo(nombre): boolean
rolEsGlobal(nombre): boolean
validarAlcanceSobreUsuario(actor, idUsuario): Promise<void>
resolverHospitalDeAsignacion(actor, rolNombre, idHospitalSolicitado): string | null
```

`validarAlcanceSobreUsuario`:

- Si `actor.idHospitalActivo` es `null` y tiene `SUPER_ADMIN` global: permite.
- Si tiene hospital: exige al menos una asignación activa del usuario target en ese hospital. Si no, `403 USUARIO_FUERA_DE_ALCANCE`.
- No usa el perfil profesional ni el hospital del token: usa `usuario_rol`.

`listar(actor, query)`:

- `actor.idHospitalActivo != null`: lista solo ese hospital.
- `actor.idHospitalActivo == null` y `SUPER_ADMIN` global: lista todos.
- Cualquier otro caso: `403`.

`obtener(actor, id)`:

- `buscarPorId` (incluye inactivos).
- `validarAlcanceSobreUsuario`.
- Devuelve `asignaciones` con activas e históricas, `roles` activos únicos y `hospitales` activos únicos.
- No devuelve `passwordHash`.

`crear(actor, input)`:

- Validar `rolInicial` si existe:
  - `HOSPITAL_ADMIN`: `rolInicial` obligatorio, rol no administrativo, `idHospital` forzado a `actor.idHospitalActivo`; si viene otro, `403`.
  - `SUPER_ADMIN` global: si rol es global, `idHospital` debe ser `null`; si es hospitalario, `idHospital` obligatorio y activo.
  - Si no hay `rolInicial` y el actor es `HOSPITAL_ADMIN`, `422 ROL_INICIAL_REQUERIDO`.
- Crear Persona + Usuario en una sola transacción. Reusar la lógica actual de detección de DNI/email y `reutilizarPersona`.
- **No** llamar a `profesionalRepository.registrarSubtipo`.
- **No** crear `paciente`.
- Si hay `rolInicial`, insertar `usuario_rol` en la misma transacción con `idAsignadoPor = actor.usuarioId`.
- Devolver `{ id, personaId }`.

`actualizar(actor, id, input)`:

- `validarAlcanceSobreUsuario`.
- Actualizar solo campos de persona permitidos.
- Validar duplicados de email/documento si se tocan.
- No tocar roles ni perfiles asistenciales.

`agregarAsignacion(actor, idUsuario, input)`:

- `validarAlcanceSobreUsuario`.
- Resolver rol en `rolRepository.buscarPorNombre`.
- `resolverHospitalDeAsignacion`:
  - `SUPER_ADMIN`: `null`; si viene hospital, `422`.
  - `HOSPITAL_ADMIN`: si actor no es global, prohibido; si es global, hospital obligatorio y activo.
  - Staff: hospital obligatorio y activo; para `HOSPITAL_ADMIN` actor se fuerza su hospital; para global se usa el solicitado.
- Si `rolEsAdministrativo(rol)` y el actor no es `SUPER_ADMIN` global: `403 ROL_ADMIN_NO_ASIGNABLE`.
- Insertar con `idAsignadoPor = actor.usuarioId`.
- Capturar violación del índice único y devolver `409 ROL_YA_ASIGNADO`.

`quitarAsignacion(actor, idUsuario, idAsignacion)`:

- Cargar asignación activa por id; verificar que pertenezca a `idUsuario`.
- Si el actor no es global:
  - `asignacion.idHospital` debe ser `actor.idHospitalActivo`.
  - `rolEsAdministrativo(asignacion.rolNombre)` debe ser `false`.
- Si el actor se está quitando a sí mismo y es su última asignación activa: `422 ULTIMO_ROL`.
- `revocarAsignacion(idAsignacion, actor.usuarioId)`.

`darDeBaja(actor, id)`:

- Exigir `esSuperAdminGlobal(actor)`; si no, `403 SOLO_SUPER_ADMIN`.
- No permitir auto-baja (`actor.usuarioId === id`): `422 AUTO_BAJA_NO_PERMITIDA`.
- Mantener la cancelación de turnos pendientes: recorrer asignaciones activas con rol profesional y hospital, y cancelar turnos en cada hospital afectado. Si no hay asignaciones hospitalarias, no hay turnos que cancelar.
- Setear `usuario.fecha_baja = now()`.
- No borrar `usuario_rol`.

`reactivar(actor, id)`:

- Exigir `esSuperAdminGlobal(actor)`.
- Misma validación de duplicados de email/documento que hoy.
- Setear `usuario.fecha_baja = null`.

`resetearPassword(actor, id, input)`:

- `validarAlcanceSobreUsuario`.
- Mantener la lógica actual, pero sin exigir `hospitalId` de query.

### 4.5 Permisos

Archivo: `server/src/db/seeds/permisos.ts`

- Quitar `'usuarios.dar_de_baja'` de `ASIGNACIONES_ROL_SEED.HOSPITAL_ADMIN`.
- Mantener `usuarios.ver`, `usuarios.crear`, `usuarios.editar`, `usuarios.gestionar_roles` para `HOSPITAL_ADMIN`.
- `SUPER_ADMIN` conserva todos.
- `AUDITOR` conserva solo lectura.
- El seed ya reconcilia `permiso_rol` (borra los que sobran); ejecutar `npm run db:seed` después de aplicar la migración.
- No crear permisos nuevos: alcanza con los existentes.

---

## 5. Frontend

### 5.1 Tipos, servicios y hooks

Archivo: `client/src/types/usuario.ts`

- `ROLES_ASIGNABLES` incluye `SUPER_ADMIN` y `PACIENTE`; `ETIQUETAS_ROL` agrega ambos. El modal sólo muestra los roles globales a un `SUPER_ADMIN` global (plan 017).
- `Usuario` agrega `estado`, `asignaciones`, `hospitales`.
- `UsuarioDetalle` agrega `telefono`, `domicilio`, `fechaAlta`, `asignaciones`, `roles`, `hospitales`.
- `UsuarioRol` pasa a `AsignacionUsuario`:
  ```ts
  {
    id: string;
    idRol: string;
    rolNombre: string;
    idHospital: string | null;
    hospitalNombre: string | null;
    alcance: 'global' | 'hospital';
    estado: 'activa' | 'revocada';
    fechaAlta: string;
    fechaBaja: string | null;
    asignadoPor: { id: string; nombre: string; apellido: string } | null;
    revocadoPor: { id: string; nombre: string; apellido: string } | null;
  }
  ```
- `CrearUsuarioRequest`: quitar `roles` y `matriculas`; agregar `rolInicial?: { rol: RolAsignable; idHospital?: string | null }`.
- `AsignarRolRequest`: `{ rol: RolAsignable; idHospital?: string | null }`.
- `ListarUsuariosQuery.hospitalId` opcional.

Archivo: `client/src/services/usuario.service.ts`

- `listar`: agregar `hospitalId` solo si viene.
- `obtener`: sin `hospitalId`.
- `crear`, `actualizar`, `agregarRol`, `quitarRol`, `resetearPassword`, `darDeBaja`, `reactivar`: sin `hospitalId` de query.
- `quitarRol(id, idAsignacion)` usa `DELETE /usuarios/:id/roles/:idAsignacion`.

Archivo: `client/src/hooks/useUsuarios.ts`

- `useUsuarios(query)` usa `['usuarios', 'list', query]`.
- `useUsuarioDetalle(id)` usa `['usuarios', 'detail', id]`; habilitado si `id` existe.
- No exigir `hospitalId`.

Archivo: `client/src/hooks/useUsuariosMutations.ts`

- Invalidar `['usuarios']` en todas las mutaciones.
- Invalidar `['auth', 'me']` en asignar/revocar/crear/editar/baja/reactivar, porque los roles del usuario actual o de otros pueden cambiar la sesión visible.
- `quitarRol` recibe `idAsignacion`.
- En error, mostrar `mensajeDeError` y mantener el modal abierto.

### 5.2 Contexto rol/hospital

Archivo: `client/src/context/VistaContextValue.tsx`

Agregar al contrato:

```ts
type VistaContextValue = {
  vistas: Vista[];
  vistaActiva: Vista | null;
  cambiando: boolean;
  requiereSeleccion: boolean;
  errorCambio: string | null;
  cambiarVista: (id: string) => Promise<void>;
};
```

Archivo: `client/src/context/VistaContext.tsx`

Inicialización:

- Recalcular cuando cambie la identidad de la sesión (`session.usuarioId` o equivalente) o el conjunto de asignaciones.
- Leer `curita.vista.activa`.
- Aceptar el valor exacto `vista.id` y, por compatibilidad, un `idRol` guardado por versiones anteriores.
- Si el guardado es válido, usarlo.
- Si no es válido:
  - 0 vistas: `null`, limpiar storage y `curita.rol.activo`.
  - 1 vista: seleccionarla automáticamente.
  - 2+ vistas: `null`, limpiar storage y `curita.rol.activo`; `requiereSeleccion = true`.
- Si la sesión cambia y la vista activa dejó de existir, repetir la regla anterior. Si sigue existiendo, conservarla.

Cambio de contexto:

```ts
async function cambiarVista(id: string) {
  if (cambiando) return;
  const target = vistas.find((v) => v.id === id);
  if (!target) return;

  setCambiando(true);
  setErrorCambio(null);
  try {
    await queryClient.cancelQueries();
    const fresh = await queryClient.fetchQuery({
      queryKey: ['auth', 'me'],
      queryFn: getMe,
      staleTime: 0,
    });
    const freshVistas = vistasDeSession(fresh);
    const freshTarget = freshVistas.find((v) => v.id === id);
    if (!freshTarget) throw new Error('La asignación ya no está disponible.');

    queryClient.setQueryData(['auth', 'me'], fresh);
    setVistaActivaState(freshTarget);
    escribirRolActivo(freshTarget.id);
    localStorage.setItem(VISTA_ACTIVA_KEY, freshTarget.id);

    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== 'auth',
    });

    navigate(homeDeVista(freshTarget), { replace: true });
    toast.success('Contexto actualizado', `Ahora operás como ${etiquetaDeVista(freshTarget)}.`);
  } catch (error) {
    // No se toca vistaActiva: se conserva el contexto anterior.
    const message = mensajeDeError(error);
    setErrorCambio(message);
    toast.error('No se pudo cambiar el contexto', message);
  } finally {
    setCambiando(false);
  }
}
```

- `useToast` está disponible porque `ToastProvider` envuelve `App`.
- En `signOut`, limpiar `curita.vista.activa`, `curita.rol.activo` y el estado de vista para no filtrar el contexto entre usuarios.
- No ejecutar queries dependientes del contexto mientras `vistaActiva` sea `null` y haya más de una vista.

Archivo: `client/src/components/dashboard/VistaSelector.tsx`

Reescribir como `ContextoVista` (se puede conservar el nombre exportado para no romper imports):

- **Siempre visible** en el header si hay sesión.
- 0 vistas: card compacta “Sin contexto asignado”.
- 1 vista: card **no interactiva** (`div`, sin chevron, sin hover, sin `onClick`) con:
  - icono (`Globe` si global, `Building2` si hospital),
  - nombre del rol (`ETIQUETAS_ROL`),
  - nombre del hospital o “Acceso global”.
- 2+ vistas: dropdown de una sola selección:
  - trigger con la vista activa o “Seleccionar contexto” si no hay,
  - cada opción muestra rol + hospital/global + check de seleccionado,
  - `isDisabled` y spinner cuando `cambiando`,
  - `aria-label="Contexto de trabajo"`,
  - al seleccionar, `void cambiarVista(id)`.
- Si no hay vista activa y hay varias, el trigger usa estilo de advertencia.
- Sin duplicar el rol en `UserMenu`.

Archivo: `client/src/components/dashboard/DashboardLayout.tsx`

- `VistaProvider` envuelve un componente interno `DashboardShell` que puede usar `useVista`.
- Si `requiereSeleccion`: renderizar header + sidebar + `<SeleccionContexto />` en el `main`, **sin** `<Outlet />`.
- Si `vistas.length === 0`: renderizar “Sin roles asignados. Contactá al administrador.” sin `<Outlet />`.
- Si hay vista activa: renderizar `<Outlet />`.
- Mantener el layout responsive y el modo minimizado del sidebar.

Nuevo: `client/src/components/dashboard/SeleccionContexto.tsx`

- Panel centrado con título “Elegí un contexto de trabajo”.
- Lista de botones/cards con cada asignación (rol + hospital/global).
- Al elegir, `await cambiarVista(id)`; el panel desaparece cuando `vistaActiva` queda seteada.
- Mientras `cambiando`, deshabilitar botones y mostrar spinner.
- Si falla, mostrar el error inline y permitir reintentar; no navegar.

Archivo: `client/src/components/dashboard/DashboardHeader.tsx`

- Renderizar `<ContextoVista />` siempre.
- Quitar el chip de rol de `UserMenu` para evitar duplicación.
- En mobile, el contexto puede ser una card compacta; no ocultarlo.

### 5.3 Página de Usuarios

Nuevo: `client/src/pages/dashboard/Usuarios.tsx`

- Ruta `/dashboard/usuarios`.
- Filtros en URL (`useSearchParams`): `q`, `estado`, `rol`, `hospitalId`, `pagina`.
- Búsqueda por nombre, apellido, documento o email.
- Estado: activos, deshabilitados, todos.
- Rol: catálogo de roles.
- Hospital:
  - `HOSPITAL_ADMIN`: sin selector; usa su hospital.
  - `SUPER_ADMIN` global: selector “Todos los hospitales” + hospitales.
- Tabla con columnas mínimas:
  - Persona (nombre + apellido)
  - Documento
  - Email
  - Estado de cuenta (chip)
  - Roles asignados (chips)
  - Hospitales asociados (chips)
  - Acciones
- Acciones:
  - Ver detalle.
  - Asignar rol (abre modal).
  - Restablecer contraseña.
  - Deshabilitar/Habilitar cuenta **solo** si `useEsSuperAdminGlobal()` y `useTienePermiso('usuarios.dar_de_baja')`.
- Botón “Nueva cuenta” si `usuarios.crear`.
- Paginación con el componente existente.
- Estado vacío, loading y error con reintento.
- No mostrar columnas de matrícula, especialidad ni tipo profesional.

Nuevo: `client/src/pages/dashboard/UsuarioDetalle.tsx`

- Ruta `/dashboard/usuarios/:id`.
- Header: volver, nombre completo, chip de estado, botones de cuenta.
- Tabs:
  1. **Cuenta**: datos de persona, email, documento, teléfono, domicilio, fecha de alta, último acceso si existe, estado. Botón “Editar datos”.
  2. **Roles y autorizaciones**: tabla con rol, hospital, alcance, estado, fecha de asignación, asignado por, fecha de revocación, revocado por, acciones.
- Tabla de asignaciones:
  - Activas primero; históricas después (o filtro “Activas / Historial”).
  - Acción “Revocar” solo en activas y si el actor puede gestionar esa asignación.
  - `HOSPITAL_ADMIN` no ve acciones sobre roles administrativos ni globales, ni sobre otros hospitales.
- Botón “Asignar rol” si `usuarios.gestionar_roles`.
- Si no hay roles activos: aviso “La cuenta no puede operar hasta que se le asigne al menos un rol”.
- Si la cuenta está deshabilitada: aviso y acciones de rol deshabilitadas hasta reactivar.

Nuevo: `client/src/components/usuarios/AsignarRolModal.tsx`

- Props: `usuario`, `asignaciones`, `esSuperAdminGlobal`, `hospitalActivo`, `hospitales`, `onSubmit`, `isPending`, `error`.
- Select de rol:
  - `SUPER_ADMIN` global: todos los roles asignables.
  - `HOSPITAL_ADMIN`: solo roles no administrativos ni globales.
- Select de hospital:
  - `SUPER_ADMIN` global: obligatorio para roles hospitalarios; deshabilitado para `SUPER_ADMIN`.
  - `HOSPITAL_ADMIN`: fijo a su hospital y deshabilitado.
- Validación en cliente solo para UX; el backend repite todo.
- Mensajes:
  - “Los roles administrativos y globales solo los asigna un SUPER_ADMIN global.”
  - “Este rol requiere hospital.”
  - “Ya existe una asignación activa para ese rol y hospital.”
- No pedir matrícula, especialidad ni datos profesionales.

Nuevo: `client/src/components/usuarios/RevocarRolModal.tsx`

- Confirmación con rol, hospital y advertencia de pérdida de acceso.
- Texto distinto si es la última asignación del usuario.
- No permitir confirmar si el backend ya rechazó; mostrar error.

Modificar: `client/src/components/usuarios/UsuariosTable.tsx`

- Nuevas columnas y acciones.
- Mantener accesibilidad y estilos actuales.
- Actualizar story de Storybook con datos de ejemplo (global/hospital, activo/deshabilitado, múltiples roles).

Modificar: `client/src/components/usuarios/UsuarioFormModal.tsx`

- Dejar solo datos de cuenta.
- Quitar selects de roles, matrículas y especialidades.
- Agregar sección opcional “Rol inicial”:
  - `HOSPITAL_ADMIN`: obligatoria, solo roles no administrativos ni globales, hospital fijo.
  - `SUPER_ADMIN`: opcional, con selector de hospital cuando corresponda.
- Modo edición: sin rol inicial.
- Mantener validaciones de DNI/email y reutilización de persona.

### 5.4 Separar Profesionales

Archivo: `client/src/pages/dashboard/Profesionales.tsx`

- Quitar:
  - `useUsuarios`, `useUsuarioDetalle`, `useUsuariosMutations`.
  - `UsuariosTable`, `UsuarioFormModal`, `UsuarioRolesModal`, `BajaConfirmModal`, `ResetPasswordUsuarioModal`.
  - Columnas de cuenta, estado, roles y acciones de usuarios.
- Mantener:
  - listado de profesionales (`GET /profesionales`),
  - filtro por especialidad,
  - modal de especialidades (`ProfesionalEspecialidadesModal`),
  - configuración de tolerancia del hospital si corresponde.
- Agregar en `client/src/services/profesional.service.ts`:
  - `listarProfesionales({ pagina, porPagina, idEspecialidad, soloActivos })`.
- Tipos: reusar `Profesional` de `client/src/types/profesional.ts`.
- La UI de alta profesional no se incluye en este plan; el endpoint `POST /profesionales/...` se conserva. Si se necesita, se planifica aparte para no mezclar Persona/Usuario/Profesional.

### 5.5 Rutas y navegación

Archivo: `client/src/routes/AppRoutes.tsx`

- Quitar el redirect `/dashboard/usuarios` → `Profesionales`.
- Agregar:
  ```tsx
  <Route element={<RequirePermiso permiso="usuarios.ver" />}>
    <Route path="usuarios" element={<Usuarios />} />
    <Route path="usuarios/:id" element={<UsuarioDetalle />} />
  </Route>
  <Route element={<RequirePermiso permiso="profesionales.ver" />}>
    <Route path="profesionales" element={<Profesionales />} />
  </Route>
  ```
- Mantener `DashboardLayout` como layout del área.

Archivo: `client/src/lib/dashboard-nav.ts`

- Agregar ítem **Usuarios** (`UserCog` o `Users`), ruta `/dashboard/usuarios`, roles `[SUPER_ADMIN, HOSPITAL_ADMIN, AUDITOR]`, permiso `usuarios.ver`.
- Cambiar Profesionales a permiso `profesionales.ver` y roles que lo tengan (staff).
- `labelForPath`: resolver `/dashboard/usuarios/:id` como “Detalle de usuario” y `/dashboard/usuarios` como “Usuarios”.

---

## 6. Pruebas

### 6.1 Server: unitarias de service

Actualizar `server/tests/usuario-service.test.ts` y agregar `server/tests/usuario-asignaciones.test.ts`.

Escenarios mínimos:

- **A. SUPER_ADMIN global**
  - Lista todos los usuarios sin `hospitalId`.
  - Crea `HOSPITAL_ADMIN` con hospital A; rechaza `HOSPITAL_ADMIN` sin hospital.
  - Crea `SUPER_ADMIN` con `idHospital = null`; rechaza `SUPER_ADMIN` con hospital.
  - Asigna `SUPER_ADMIN` global y `HOSPITAL_ADMIN` en A.
  - Puede deshabilitar/reactivar cuentas.
- **B. HOSPITAL_ADMIN A**
  - Lista solo usuarios con asignación activa en A.
  - No ve usuarios solo de B (404/403).
  - No puede asignar `SUPER_ADMIN` ni `HOSPITAL_ADMIN`.
  - No puede revocar una asignación de B.
  - No puede deshabilitar/reactivar (403 aunque llame directo al endpoint).
  - Puede asignar `MEDICO` en A; no puede asignarlo en B.
- **C. Validación backend**
  - Llamadas directas sin permisos o con rol equivocado devuelven 403.
  - `HOSPITAL_ADMIN` con body `idHospital` de B devuelve 403.
  - `SUPER_ADMIN` con hospital en rol global devuelve 422.
  - Rol hospitalario sin hospital devuelve 422.
  - Duplicado devuelve 409.
- **D. Separación de perfiles**
  - Asignar `MEDICO` no crea fila en `medico` ni matrícula.
  - Revocar `MEDICO` no borra `persona`, `paciente` ni `profesional`.
  - Crear cuenta no crea `profesional`; sólo crea/asegura `paciente` si el rol inicial es `PACIENTE` (plan 017).
- **E. Auditoría**
  - `id_asignado_por` queda con el actor.
  - `fecha_baja` e `id_revocado_por` quedan al revocar.
  - Reactivar una asignación limpia `fecha_baja` y `id_revocado_por`.
- **F. Autoprotección**
  - Un actor no puede quitarse su última asignación activa.
  - `SUPER_ADMIN` no puede auto-deshabilitarse.
- **G. Estado de cuenta**
  - Usuario deshabilitado no puede iniciar sesión.
  - Sus asignaciones siguen existiendo.
  - Al reactivar, vuelve a poder iniciar sesión.

### 6.2 Server: integración HTTP

Extender `server/tests/*` de rutas con supertest:

- `GET /usuarios?hospitalId=` con `HOSPITAL_ADMIN` de otro hospital → 403.
- `POST /usuarios/:id/roles` con `HOSPITAL_ADMIN` y rol `HOSPITAL_ADMIN` → 403.
- `DELETE /usuarios/:id/roles/:idAsignacion` de otro hospital → 403.
- `POST /usuarios/:id/baja` con `HOSPITAL_ADMIN` → 403.
- `POST /usuarios/:id/baja` con `SUPER_ADMIN` global → 200.
- `GET /usuarios/:id` de usuario deshabilitado con `SUPER_ADMIN` → 200; con `HOSPITAL_ADMIN` sin asignación en su hospital → 403.
- `POST /usuarios` con `HOSPITAL_ADMIN` sin `rolInicial` → 422.
- `POST /usuarios` con `HOSPITAL_ADMIN` y `rolInicial` no administrativo en su hospital → 201.

### 6.3 Cliente: Storybook

Actualizar/crear stories:

- `ContextoVista`: una vista (card no interactiva), múltiples (dropdown), sin contexto, cambiando (spinner), error.
- `UsuariosTable`: activo/deshabilitado, roles múltiples, hospitales múltiples, acciones según permisos.
- `AsignarRolModal`: `SUPER_ADMIN` global, `HOSPITAL_ADMIN`, rol global, rol hospitalario, error de duplicado.
- `SeleccionContexto`: varias asignaciones, cambiando, error.

### 6.4 Escenarios manuales A–G

1. **A**: iniciar como `SUPER_ADMIN` global; crear `HOSPITAL_ADMIN` en Hospital A; verificar que no se pueda guardar sin hospital; asignar `SUPER_ADMIN` global; deshabilitar y reactivar.
2. **B**: iniciar como `HOSPITAL_ADMIN` A; verificar listado solo de A; intentar asignar `HOSPITAL_ADMIN` y rol en B por UI y por request directo; verificar 403.
3. **C**: con `HOSPITAL_ADMIN`, intentar `POST /baja` directo; verificar 403. Con `SUPER_ADMIN`, intentar `SUPER_ADMIN` con hospital; verificar 422.
4. **D**: asignar `MEDICO` a una persona sin perfil profesional; verificar que no aparece matrícula ni fila profesional; revocar y verificar que la persona sigue existiendo.
5. **E**: asignar y revocar; verificar en detalle “Asignado por”, fecha, “Revocado por” y fecha.
6. **F**: como usuario con una sola asignación, intentar quitarse el último rol; verificar 422 y que la UI muestre el error.
7. **G**: usuario con dos asignaciones (Hospital A y Hospital B); verificar card con una sola, dropdown con dos, persistencia al recargar, selección obligatoria al limpiar storage, cambio de caché, loading, toast de éxito y conservación del contexto ante error de red.

---

## 7. Tareas de implementación

### Bloque 0 — Preparación

- [ ] 0.1 Crear rama `feat/admin-usuarios-contexto` (solo si el usuario lo pide; no commitear). **No solicitado:** se trabajó sobre el working tree actual.
- [x] 0.2 Revisar el working tree y no sobrescribir cambios ajenos.
- [x] 0.3 Confirmar que el plan 012 sigue siendo la referencia de `X-Rol-Activo`.
- [x] 0.4 Ejecutar baseline: `server npm test`, `server npm run typecheck`, `client npm run build`.

### Bloque 1 — Modelo y migración

- [x] 1.1 Agregar `idAsignadoPor` e `idRevocadoPor` en `usuario_rol.ts`.
- [x] 1.2 `npm run db:generate`.
- [x] 1.3 Revisar y completar la migración con FKs, función y trigger.
- [ ] 1.4 Verificar datos inválidos con la consulta de la sección 3.2. **Pendiente de ejecución sobre la base local.**
- [ ] 1.5 `npm run db:migrate`. **Migración generada y revisada; aplicación local no verificada en esta sesión.**
- [x] 1.6 Actualizar `docs/models/` (`usuario_rol`, `mer.sql`).

### Bloque 2 — Permisos

- [x] 2.1 Quitar `usuarios.dar_de_baja` de `HOSPITAL_ADMIN`.
- [x] 2.2 Verificar que `SUPER_ADMIN` conserve todos los permisos.
- [ ] 2.3 Ejecutar `npm run db:seed` y verificar `permiso_rol`. **Pendiente de ejecución sobre la base local.**

### Bloque 3 — Backend: repositorios

- [x] 3.1 Implementar `listar` global/por hospital con filtros y paginación.
- [x] 3.2 Implementar `buscarPorId` con datos de cuenta e inactivos.
- [x] 3.3 Implementar `listarAsignacionesDeUsuarios`.
- [x] 3.4 Implementar `listarTodasPorUsuario` con auditoría.
- [x] 3.5 Implementar `buscarAsignacionActiva`, `buscarAsignacionPorId`, `crearAsignacion`, `revocarAsignacion`, `contarAsignacionesActivas`.
- [x] 3.6 Ajustar tipos y exports.

### Bloque 4 — Backend: service

- [x] 4.1 Helpers de alcance y roles.
- [x] 4.2 `listar` y `obtener` con alcance real.
- [x] 4.3 `crear` sin perfil profesional, con rol inicial opcional/obligatorio según actor.
- [x] 4.4 `actualizar` solo datos de persona.
- [x] 4.5 `agregarAsignacion` con reglas de rol/hospital.
- [x] 4.6 `quitarAsignacion` con reglas de alcance y última asignación.
- [x] 4.7 `darDeBaja`/`reactivar` solo `SUPER_ADMIN` global.
- [x] 4.8 `resetearPassword` sin hospital obligatorio.
- [x] 4.9 Cancelación de turnos al deshabilitar, recorriendo asignaciones profesionales.
- [x] 4.10 Mensajes de error nuevos (`ROL_INICIAL_REQUERIDO`, `ROL_ADMIN_NO_ASIGNABLE`, `USUARIO_FUERA_DE_ALCANCE`, `ULTIMO_ROL`, `AUTO_BAJA_NO_PERMITIDA`, `SOLO_SUPER_ADMIN`).

### Bloque 5 — Backend: schemas, rutas y wiring

- [x] 5.1 Actualizar schemas.
- [x] 5.2 Actualizar controller (nuevos parámetros y respuesta).
- [x] 5.3 Actualizar rutas y permisos.
- [x] 5.4 Crear `usuarioRequireSuperAdminGlobal` en dependencies.
- [x] 5.5 Inyectar en `app.ts`.
- [x] 5.6 Actualizar tests de wiring.

### Bloque 6 — Backend: tests

- [x] 6.1 Actualizar `usuario-service.test.ts`.
- [x] 6.2 Agregar `usuario-asignaciones.test.ts` con A–G. **Desvío:** los escenarios se consolidaron en `usuario-service.test.ts`, `usuario-routes.test.ts` y `usuario-repository.test.ts`; no se creó un archivo separado.
- [x] 6.3 Actualizar tests HTTP.
- [x] 6.4 `server npm test`.
- [x] 6.5 `server npm run typecheck`.

### Bloque 7 — Cliente: datos

- [x] 7.1 Actualizar tipos.
- [x] 7.2 Actualizar servicios.
- [x] 7.3 Actualizar hooks y mutaciones.
- [x] 7.4 Invalidación de `['auth','me']` en mutaciones de roles/estado.

### Bloque 8 — Cliente: contexto

- [x] 8.1 Extender `VistaContextValue`.
- [x] 8.2 Implementar inicialización válida y `requiereSeleccion`.
- [x] 8.3 Implementar `cambiarVista` transaccional con `fetchQuery`.
- [x] 8.4 Limpiar storage en `signOut`.
- [x] 8.5 Reescribir `VistaSelector` como card/dropdown siempre visible.
- [x] 8.6 Crear `SeleccionContexto`.
- [x] 8.7 Integrar el gate en `DashboardLayout`.
- [x] 8.8 Quitar chip de rol duplicado del `UserMenu`.

### Bloque 9 — Cliente: Usuarios

- [x] 9.1 Crear `Usuarios.tsx`.
- [x] 9.2 Crear `UsuarioDetalle.tsx`. **Desvío:** la ficha se implementó como modal `UsuarioRolesModal` con pestañas; no se creó una ruta `/dashboard/usuarios/:id`.
- [x] 9.3 Crear `AsignarRolModal.tsx`. **Desvío:** la asignación se resuelve dentro de `UsuarioRolesModal`.
- [x] 9.4 Crear `RevocarRolModal.tsx`. **Desvío:** la revocación se resuelve dentro de `UsuarioRolesModal`, con confirmación y manejo de última asignación.
- [x] 9.5 Actualizar `UsuariosTable.tsx`.
- [x] 9.6 Refactorizar `UsuarioFormModal.tsx` a solo cuenta.
- [x] 9.7 Actualizar stories.
- [x] 9.8 Verificar permisos visuales con `useTienePermiso` y `useEsSuperAdminGlobal`.

### Bloque 10 — Cliente: Profesionales y navegación

- [x] 10.1 Reducir `Profesionales.tsx` a directorio y especialidades.
- [x] 10.2 Agregar `listarProfesionales` al service.
- [x] 10.3 Actualizar `AppRoutes.tsx`.
- [x] 10.4 Actualizar `dashboard-nav.ts`. **Ajuste:** Profesionales quedó visible para `SUPER_ADMIN` y `HOSPITAL_ADMIN`, porque `GET /profesionales` sigue reservado a administradores; Usuarios incluye `AUDITOR` en modo lectura.
- [x] 10.5 Verificar que no queden imports de usuarios en Profesionales.

### Bloque 11 — QA y cierre

- [x] 11.1 `server npm test`.
- [x] 11.2 `server npm run lint`.
- [x] 11.3 `server npm run typecheck`.
- [x] 11.4 `client npm run lint`.
- [x] 11.5 `client npm run build`.
- [x] 11.6 `client npm run storybook` y revisar stories. **Se ejecutó `npm run build-storybook`; no se levantó el servidor interactivo.**
- [ ] 11.7 Ejecutar escenarios manuales A–G. **No se ejecutó una prueba manual E2E; los escenarios A–G se cubren con tests automatizados y stories.**
- [x] 11.8 Verificar que no haya cambios en `native/`.
- [x] 11.9 Reporte final.

---

## Desvíos de implementación

| Plan original | Implementación final | Motivo |
| --- | --- | --- |
| `UsuarioDetalle.tsx` + ruta `/dashboard/usuarios/:id` | Ficha en modal `UsuarioRolesModal` con pestañas “Cuenta” y “Roles” | Mantener el listado como única ruta y evitar duplicar navegación/estado |
| `AsignarRolModal.tsx` y `RevocarRolModal.tsx` separados | Asignación y revocación dentro de `UsuarioRolesModal` | La ficha ya reúne cuenta, roles e historial; menos modales y menos estados duplicados |
| `server/tests/usuario-asignaciones.test.ts` | Escenarios A–G distribuidos en `usuario-service.test.ts`, `usuario-routes.test.ts` y `usuario-repository.test.ts` | Evitar un archivo extra con mocks duplicados |
| Profesionales visible para todo el staff con `profesionales.ver` | Visible para `SUPER_ADMIN` y `HOSPITAL_ADMIN` | `GET /profesionales` sigue restringido a administradores en el backend |
| `labelForPath` para `/dashboard/usuarios/:id` | Solo se resolvió `/dashboard/usuarios` | No existe la ruta de detalle por decisión de UI |
| `AUDITOR` solo en la navegación | `AUDITOR` también incluido en el middleware de lectura de `/usuarios` | Alinear el permiso `usuarios.ver` con el acceso real, sin habilitar mutaciones |
| `useHospitales` según roles de sesión | `SUPER_ADMIN` global se detecta desde la **vista activa** | Evitar que un usuario con otra vista activa vea el catálogo global por tener `SUPER_ADMIN` en sesión |

---

## 8. Reporte final

### 8.1 Resultado

El módulo de Usuarios y el selector de contexto quedaron implementados en `server` y `client`, con documentación del modelo actualizada. El alta de cuenta crea **Persona + Usuario + rol inicial** y no crea ni modifica perfiles asistenciales, salvo la ficha de `paciente` cuando el rol inicial o asignado es `PACIENTE` (plan 017).

### 8.2 Modelo de datos final de `usuario_rol`

- Columnas de auditoría:
  - `id_asignado_por uuid` → `usuario.id` con `ON DELETE SET NULL`.
  - `id_revocado_por uuid` → `usuario.id` con `ON DELETE SET NULL`.
- Se conserva `id_hospital` nullable y el índice único parcial `usuario_rol_asignacion_activa_idx` con `NULLS NOT DISTINCT` y `WHERE fecha_baja IS NULL`.
- Trigger `validar_usuario_rol_alcance()`:
  - `SUPER_ADMIN` y `PACIENTE` solo con `id_hospital = NULL`.
  - El resto de los roles exige `id_hospital`.
  - Se ejecuta en `INSERT` y en `UPDATE OF id_rol, id_hospital, fecha_baja`.
- Migración: `server/src/db/migrations/0013_dazzling_shinko_yamashiro.sql`.
- Documentación: `docs/models/usuario_rol/usuario_rol.sql` y `docs/models/mer.sql`.

### 8.3 Endpoints

| Método | Ruta | Permiso |
| --- | --- | --- |
| `GET` | `/usuarios` | `usuarios.ver` |
| `GET` | `/usuarios/:id` | `usuarios.ver` |
| `POST` | `/usuarios` | `usuarios.crear` |
| `PATCH` | `/usuarios/:id` | `usuarios.editar` |
| `POST` | `/usuarios/:id/roles` | `usuarios.gestionar_roles` |
| `DELETE` | `/usuarios/:id/roles/:idAsignacion` | `usuarios.gestionar_roles` |
| `POST` | `/usuarios/:id/baja` | `usuarios.dar_de_baja` + `SUPER_ADMIN` global |
| `POST` | `/usuarios/:id/reactivar` | `usuarios.dar_de_baja` + `SUPER_ADMIN` global |
| `POST` | `/usuarios/:id/reset-password` | `usuarios.editar` |

El listado acepta `q`, `rol`, `estado`, `pagina`, `porPagina` y `hospitalId` opcional. El alcance real se resuelve desde `X-Rol-Activo` y las asignaciones activas, no desde el frontend.

### 8.4 Cliente

- Página `pages/dashboard/Usuarios.tsx`:
  - listado, búsqueda, filtros, paginación, alta, edición, ficha, roles, baja/reactivación y reset de contraseña.
- `components/usuarios/UsuariosTable.tsx`:
  - columnas Persona, Documento, Email, Estado, Roles, Hospitales y Acciones.
- `components/usuarios/UsuarioRolesModal.tsx`:
  - datos de cuenta, roles con alcance/hospital/estado/fecha/administrador y acciones.
- `components/dashboard/VistaSelector.tsx`:
  - tarjeta sin asignaciones, tarjeta no interactiva con una sola, dropdown con varias.
- `components/dashboard/SeleccionContexto.tsx`:
  - gate obligatorio cuando hay varias asignaciones y no hay contexto válido.
- `context/VistaContext.tsx`:
  - persistencia, recuperación validada, `getMe`, limpieza de caché y conservación del contexto anterior ante error.
- `pages/dashboard/Profesionales.tsx`:
  - directorio, filtro por especialidad, modal de especialidades y tolerancia del hospital.

### 8.5 Reglas de autorización verificadas en backend

- `SUPER_ADMIN` global puede asignar `SUPER_ADMIN` sin hospital, `PACIENTE` sin hospital y `HOSPITAL_ADMIN` con hospital.
- `HOSPITAL_ADMIN` solo opera sobre usuarios y asignaciones de su hospital activo.
- `HOSPITAL_ADMIN` no puede asignar ni revocar roles administrativos ni globales.
- Solo `SUPER_ADMIN` global puede habilitar o deshabilitar cuentas.
- No se puede revocar la última asignación activa del actor.
- `AUDITOR` puede leer usuarios de su hospital, pero no mutar.
- Asignar o revocar roles no toca `persona`, `profesional`, `medico`, `enfermero` ni `farmaceuta`; asignar `PACIENTE` asegura o reactiva su ficha de paciente (plan 017).

### 8.6 Pruebas ejecutadas

- Server:
  - `npm test -- --run`: **53 archivos, 997 tests pasando**.
  - `npm run typecheck`: OK.
  - `npm run lint`: OK.
- Client:
  - `npm run typecheck`: OK.
  - `npm run lint`: 0 errores; quedan warnings de Storybook por nombres redundantes.
  - `npm run build`: OK.
  - `npm run build-storybook`: OK.
- `native/`: sin cambios.

### 8.7 Pendientes y riesgos

- No se ejecutaron los escenarios manuales A–G en una base real; están cubiertos por tests automatizados y stories.
- No se verificó en esta sesión la aplicación de la migración `0013` ni el `db:seed` sobre la base local.
- El detalle de usuario no tiene ruta propia; si se necesita enlazar desde fuera, habrá que agregar `/dashboard/usuarios/:id`.
- El backend de profesionales sigue restringido a administradores; la navegación se alineó a esa restricción.
- Quedan warnings de lint en stories por `storybook/no-redundant-story-name`; no bloquean el build.

---

## 9. Decisiones cerradas

| Tema | Resolución |
| --- | --- |
| Alta de cuentas por `HOSPITAL_ADMIN` | Permitida con `rolInicial` no administrativo ni global en su hospital |
| `PACIENTE` en el módulo | Asignable sólo por `SUPER_ADMIN` global; se mantiene el alta pública (plan 017) |
| Alta profesional | Fuera de este plan; `Profesionales` queda como directorio |
| Revocación de roles administrativos o globales por `HOSPITAL_ADMIN` | Prohibida; solo `SUPER_ADMIN` global |
| Nombre del rol | Se mantiene `HOSPITAL_ADMIN`; en UI se muestra “Administrador de hospital” |
| Ficha de usuario | Modal con pestañas, sin ruta separada |

---

## 10. Criterios de aceptación

- [x] `/dashboard/usuarios` existe, lista, busca, filtra y pagina según el contexto activo.
- [x] El detalle muestra cuenta y tabla de roles/autorizaciones con auditoría.
- [x] `SUPER_ADMIN` puede asignar `SUPER_ADMIN` global y `HOSPITAL_ADMIN` con hospital.
- [x] `HOSPITAL_ADMIN` no puede asignar roles administrativos ni globales, operar en otro hospital ni habilitar/deshabilitar.
- [x] El backend rechaza accesos cruzados aunque se llame directo a la API.
- [x] Asignar/revocar roles no modifica perfiles asistenciales; `PACIENTE` asegura/reactiva su ficha de paciente (plan 017).
- [x] El header muestra card no interactiva con una sola asignación y dropdown con varias.
- [x] La selección se persiste, se recupera si es válida y se limpia si no lo es.
- [x] Con varias asignaciones y sin contexto previo se exige seleccionar antes de operar.
- [x] Cambiar contexto cancela queries, refresca sesión, limpia caché y navega al home de la vista.
- [x] Si falla el cambio, se conserva el contexto anterior y se muestra el error.
- [x] Pasan tests, lint, typecheck y build del server y del client.
