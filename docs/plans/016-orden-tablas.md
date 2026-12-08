# Ordenamiento de tablas

> **For agentic workers:** pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla. No hacer `git add` ni `git commit` salvo pedido explícito.

**Goal:** que todas las tablas de datos del `client` tengan encabezados clicables que ordenen la totalidad del conjunto filtrado (no solo la página visible), con un ciclo de dos estados —ascendente y descendente—, ignorando tildes y mayúsculas al ordenar texto, y dejando la columna de acciones siempre fuera del ordenamiento.

**Architecture:** el ordenamiento se centraliza en `DataTable` y en dos utilidades compartidas (`server/src/lib/orden.ts` y `client/src/lib/tabla.ts`). Las tablas paginadas delegan el orden al backend mediante `orden`/`direccion` en el query string y reflejan el estado en la URL; las tablas no paginadas ordenan en memoria con el mismo criterio. En SQL, `ordenarTexto` normaliza con `lower` + `translate`; en memoria, `localeCompare` usa `sensitivity: 'base'`. La columna implícita de acciones de `DataTable` no declara `sortValue`, por lo que nunca es ordenable.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest; React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3 (react-aria-components), TanStack Query v5, React Router v8.

**Referencias:** `docs/plans/008-gestion-usuarios.md`, `docs/plans/013-farmacia-dispensacion.md`, `docs/plans/015-admin-usuarios-contexto.md`.

**Nota de ejecución:** sin commits (working tree). No ejecutar `git add` / `git commit`.

**Estado:** implementado en `server` y `client`. Los checkboxes reflejan el estado real. Las columnas de nombre se separaron en Apellido/Nombre en Usuarios, Profesionales, Pacientes, Estudios y Recetas; el ciclo de orden quedó en dos estados (ascendente ↔ descendente) y el orden de texto ignora tildes y mayúsculas. Verificado con: server `npm test` (54 archivos / 1011 tests), `npm run typecheck` y `npm run lint`; client `npm run typecheck`, `npm run lint`, `npm run build` y `npm run build-storybook`. Queda pendiente la revisión manual en navegador de los escenarios combinados filtro + orden + página 1.

---

## 1. Contrato de la API

| Parámetro   | Valores                                   | Default |
| ----------- | ----------------------------------------- | ------- |
| `orden`     | clave de columna aceptada por el endpoint | ausente |
| `direccion` | `asc` \| `desc`                           | `asc`   |

Reglas:

- Sin `orden` se conserva el orden por defecto histórico de cada endpoint.
- `orden` inválido para el endpoint responde `400` (validación Zod del query).
- `direccion` inválida responde `400`.
- `NULL` y cadenas vacías van al final en ambas direcciones (`NULLS LAST`).
- El orden de texto ignora tildes de vocales y mayúsculas; la `ñ` se conserva como letra distinta.
- Todo orden termina con un desempate estable por `id` (o la PK equivalente).
- El orden se aplica antes de `limit`/`offset`: pagina el conjunto completo, no la página.
- `orden` y `direccion` conviven con los filtros existentes (`q`, `estado`, `hospitalId`, etc.).

## 2. Claves por módulo

| Endpoint             | Claves                                                                      | Implementación              |
| -------------------- | --------------------------------------------------------------------------- | --------------------------- |
| `GET /usuarios`      | `apellido`, `nombre`, `documento`, `email`, `estado`, `roles`, `hospitales` | SQL + subconsultas          |
| `GET /profesionales` | `apellido`, `nombre`, `tipo`, `especialidades`                              | SQL + subconsulta           |
| `GET /pacientes`     | `apellido`, `nombre`, `documento`, `obraSocial`, `contacto`                 | SQL                         |
| `GET /estudios`      | `apellido`, `nombre`, `estudio`, `estado`, `adjunto`                        | SQL + subconsulta           |
| `GET /farmacos`      | `nombreComercial`, `presentacion`, `contenido`                              | SQL                         |
| `GET /lotes`         | `farmaco`, `cantidad`, `disponible`, `vencimiento`, `estado`                | SQL + subconsulta           |
| `GET /recetas`       | `apellido`, `nombre`, `farmaco`, `pendientes`, `fecha`, `estado`            | SQL + subconsulta           |
| `GET /hospitales`    | `logo`, `nombre`, `cuit`, `contacto`, `direccion`, `tolerancia`, `estado`   | En memoria antes de paginar |

Las columnas que combinaban nombre y apellido se separaron en `apellido` y `nombre` en Usuarios, Profesionales, Pacientes, Estudios y Recetas. `roles`, `hospitales`, `tipo`, `especialidades`, `estado`, `pendientes` se resuelven con subconsultas correlacionadas para que el orden se evalúe en la base sobre el conjunto completo.

En Usuarios, `roles`/`hospitales` respetan el alcance del actor: un usuario no global ordena solo por las asignaciones de su hospital activo, igual que las columnas que muestra la respuesta.

## 3. Contrato del cliente

```ts
type SortDirection = "ascending" | "descending";
type SortDescriptor = { column: string; direction: SortDirection };
```

`DataTable` agrega:

- `sorting?: 'client' | 'server'` (default `client`).
- `sortDescriptor?: SortDescriptor | null` (null = sin orden inicial) y `onSortChange?: (descriptor) => void` para el modo controlado. El ciclo solo emite ascendente/descendente.
- `Column.sortValue?: (item) => string | number | boolean | Date | null | undefined` para el modo cliente.

Reglas:

- Sin `sortValue` (o con la clave `actions`) la columna no es ordenable.
- En `server` la tabla no reordena `items`; solo refleja el descriptor y notifica cambios.
- En `client` la tabla ordena en memoria con `sortValue` y desempate estable por `rowKey`.
- Ciclo al hacer clic: ascendente ↔ descendente (sin volver al orden original).
- Sin orden inicial, el primer clic arranca en ascendente; al cambiar de columna también.
- En tablas paginadas, ordenar elimina `pagina` para volver a la página 1.
- El estado del orden paginado vive en la URL (`orden`, `direccion`) para que el listado sea compartible.

## 4. Tablas alcanzadas

| Tabla                    | Modo   | Observación                                     |
| ------------------------ | ------ | ----------------------------------------------- |
| `UsuariosTable`          | server | URL `orden`/`direccion`; alcance por hospital   |
| `Profesionales` (inline) | server | URL `orden`/`direccion`                         |
| `PacientesTable`         | server | URL `orden`/`direccion`                         |
| `EstudiosTable`          | server | URL `orden`/`direccion`                         |
| `FarmacosTable`          | server | URL propia `ordenCatalogo`/`direccionCatalogo`  |
| `LotesTable`             | server | URL `orden`/`direccion`                         |
| `RecetasTable`           | server | URL `orden`/`direccion`                         |
| `HospitalesTable`        | server | ordena el conjunto filtrado antes de paginar    |
| `CondicionesTable`       | client | `sortValue` por columna                         |
| `RolesTable`             | client | `sortValue` por columna                         |
| `PermisosTable`          | client | `sortValue` por columna                         |
| `UsuarioRolesModal`      | client | migrada a `DataTable`; conserva revocar y vacío |

`RecepcionTable` queda afuera: es una lista de tarjetas, no una tabla.

## 5. Plan de pruebas

### Server

- [x] `ordenarEnMemoria` ordena ascendente y descendente.
- [x] Valores nulos/vacíos van al final en ambas direcciones.
- [x] El desempate por id es estable.
- [x] El orden de texto ignora tildes y mayúsculas (`Álvarez` ordena como `Alvarez`).
- [x] Los schemas aceptan las claves válidas y rechazan claves/direcciones inválidas.
- [x] Filtros + orden combinados conservan el filtro y aplican el orden al total.
- [x] Paginación estable: cambiar de página no repite ni omite filas con valores empatados (desempate por `id` verificado en SQL).

### Client

- [x] Storybook: `DataTable` cliente ordena por columna y la de acciones no.
- [x] Storybook: ciclo de dos estados y cambio de columna.
- [x] Typecheck, lint y build del client.
- [ ] Revisión manual de las tablas paginadas: filtro + orden + página 1.

## 6. Implementación

### Backend

- [x] `server/src/lib/orden.ts`: dirección, `NULLS LAST`, `ordenarTexto` sin tildes/mayúsculas, comparador y orden en memoria.
- [x] Schemas de los ocho listados con `orden`/`direccion`.
- [x] Controllers/services propagan los parámetros.
- [x] Repositorios aplican el `orderBy`; campos calculados con subconsultas.
- [x] `hospital.service` ordena el conjunto filtrado antes de paginar.
- [x] Tests de helper, schemas y orden en memoria.

### Frontend

- [x] `client/src/lib/tabla.ts`: descriptor, ciclo, parámetros y comparador.
- [x] `client/src/hooks/useOrdenTabla.ts`: orden respaldado por URL.
- [x] `DataTable`: modo cliente/servidor, controlado/no controlado y acciones excluidas.
- [x] `sortValue` en Condiciones, Roles y Permisos.
- [x] `UsuarioRolesModal` migrada a `DataTable`.
- [x] Páginas paginadas conectadas al hook y a los servicios HTTP.
- [x] Storybook de `DataTable` con orden cliente y acción no ordenable.
- [x] `npm run typecheck`, `npm run lint` y `npm run build` en `client`; tests y typecheck en `server`.

## 7. Criterios de aceptación

- Toda columna de datos de las tablas listadas se puede ordenar con ratón y teclado.
- La columna de acciones nunca muestra indicador ni responde al clic.
- El orden abarca el total filtrado y se reinicia a la página 1.
- Sin `orden` la API mantiene su orden histórico, también sin distinguir tildes en texto.
- Filtros, permisos, estados de carga/vacío/error y paginación siguen funcionando.
- No se agregan dependencias.
