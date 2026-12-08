<p align="center">
  <picture>
    <img src="client/public/logo/CuritaIso.svg" alt="Isotipo de Curita" height="128" style="vertical-align: middle;"/>
  </picture>
  &nbsp;&nbsp;
  <picture>
    <img src="client/public/logo/CuritaLogo.svg" alt="Logotipo de Curita" height="72" style="vertical-align: middle;"/>
  </picture>
</p>

# Curita

Curita es un sistema de gestión hospitalaria para hospitales públicos. Cubre el
circuito completo del turno —programación, reserva, recepción, atención y
recetas—, la farmacia con stock y dispensación, la historia clínica, los
estudios del paciente, la administración de usuarios y hospitales, la auditoría
y un Hub de IA opcional.

El repositorio es un monorepo con tres piezas:

- `client`: SPA en React que consume la API.
- `server`: API HTTP en Express con PostgreSQL.
- `docs`: guías de uso, planes de implementación, flujos y modelo de datos.

## Stack

| Capa     | Tecnologías                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client` | React 19, Vite 8, TypeScript 6, Tailwind CSS v4, HeroUI v3, TanStack Query v5, React Router v8, Lucide, Storybook 10                              |
| `server` | Node.js 24, Express 5, TypeScript 6 (ESM), **Drizzle ORM** + drizzle-kit, PostgreSQL 17, Zod 4, JWT (`jose`), Argon2, Multer, Vitest 5, Supertest |
| IA       | Groq API mediante `groq-sdk` (modelos de texto y visión configurables por tarea)                                                                  |
| Infra    | Docker Compose, nginx 1.27, PostgreSQL 17 (`postgres:17-alpine`)                                                                                  |
| Calidad  | ESLint 10, Prettier 3 (`prettier-plugin-tailwindcss` en `client`), Husky 9, lint-staged, commitlint                                               |

**Drizzle ORM** es el ORM del servidor. El schema vive en
`server/src/db/schema/` y las migraciones SQL en
`server/src/db/migrations/`; ambos son la fuente de verdad de la base. Los
repositorios acceden a PostgreSQL únicamente a través de Drizzle.

## Estructura

```
curita/
├── client/                 # Frontend (React + Vite + Storybook)
│   └── src/
│       ├── routes/         # Definición de rutas
│       ├── pages/          # Pantallas del dashboard y del portal
│       ├── components/     # Componentes presentacionales
│       ├── context/        # Sesión, vista activa, asistente
│       ├── hooks/          # Data fetching y side effects (TanStack Query)
│       ├── services/       # Única capa de acceso HTTP
│       ├── types/          # Tipos sin runtime
│       └── lib/            # Primitivas (http, queryClient, helpers)
├── server/                 # API (Express + TypeScript + Drizzle)
│   └── src/
│       ├── routes/         # Wiring HTTP por módulo
│       ├── modules/        # auth, turno, receta, farmaco, lote, historia…
│       ├── db/             # Schema, migraciones y seeds
│       └── lib/            # Utilidades compartidas
├── docs/                   # Guías, planes, flujos y modelo de referencia
├── docker-compose.yml      # Stack completo (db + server + client)
└── .env.example            # Variables para Docker Compose
```

## Requisitos

- [Node.js](https://nodejs.org/) 24 o superior y npm 11+.
- [Docker](https://docs.docker.com/get-docker/) y Docker Compose v2+.
- (Opcional) PostgreSQL local si no querés usar Docker para la base.

## Puesta en marcha

### Opción A — Desarrollo local (server, client y db)

Ideal para hot reload. La base se levanta con Docker y el resto con npm.

#### 1. Base de datos

```bash
# Desde la raíz del repo
docker compose up -d db
```

#### 2. Server

```bash
cd server
cp .env.example .env
npm install
```

Completá `server/.env` con la conexión a la base. Con los valores por defecto de
Compose:

```env
PORT=3000
DATABASE_URL=postgres://curita:curita@localhost:5432/curita
JWT_SECRET=curita-dev-secret-change-me
CORS_ORIGIN=http://localhost:5173
```

Luego aplicá migraciones y sembrá los datos de demostración:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

La API queda en http://localhost:3000. Verificá:

```bash
curl http://localhost:3000/ping    # {"message":"pong"}
curl http://localhost:3000/health  # {"status":"ok","db":"up"}
```

#### 3. Client

En otra terminal:

```bash
cd client
npm install
npm run dev
```

El frontend queda en http://localhost:5173.

#### 4. Storybook (opcional)

```bash
cd client
npm run storybook   # http://localhost:6006
```

### Opción B — Empaquetado con Docker

Levanta los tres servicios (PostgreSQL + API + frontend con nginx) en
contenedores.

```bash
# Desde la raíz del repo
cp .env.example .env
docker compose up --build -d
```

Servicios disponibles:

| Servicio | URL / Puerto          |
| -------- | --------------------- |
| Frontend | http://localhost:8080 |
| API      | http://localhost:3000 |
| Postgres | `localhost:5432`      |

El frontend proxea la API:

```
http://localhost:8080/api/ping    ->  http://server:3000/ping
http://localhost:8080/api/health  ->  http://server:3000/health
```

### Variables de entorno

| Variable                                   | Uso                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD`      | Credenciales de PostgreSQL (Compose).                                 |
| `POSTGRES_DB` / `POSTGRES_PORT`            | Nombre de la base y puerto publicado.                                 |
| `DATABASE_URL`                             | Conexión que usa el server (`server/.env`).                           |
| `JWT_SECRET` / `JWT_EXPIRES_IN`            | Firma y duración del access token (8 h por defecto).                  |
| `CORS_ORIGIN`                              | Origen permitido para el frontend.                                    |
| `GROQ_API_KEY`                             | Key de Groq. Sin ella, la IA queda deshabilitada y el resto funciona. |
| `GROQ_MODEL`                               | Modelo del asistente (default `openai/gpt-oss-120b`).                 |
| `GROQ_MODEL_REDACCION`                     | Modelo de redacción (default `openai/gpt-oss-20b`).                   |
| `GROQ_MODEL_RESUMEN`                       | Modelo del resumen clínico (default `openai/gpt-oss-120b`).           |
| `GROQ_MODEL_VISION`                        | Modelo de lectura de imágenes (default `qwen/qwen3.8-27b`).           |
| `IA_TIMEOUT_MS` / `IA_MAX_TOKENS_SALIDA`   | Timeout y tope de tokens por llamada.                                 |
| `IA_LIMITE_POR_HORA` / `IA_LIMITE_POR_DIA` | Cuota de IA por usuario (20/h y 100/día por defecto).                 |

Los ejemplos completos están en `.env.example` (raíz, para Docker) y
`server/.env.example` (desarrollo con npm). Compose **no** lee `server/.env`.

## Funcionalidades

### Autenticación, roles y contexto

- Registro e inicio de sesión con JWT de 8 horas. El token solo lleva el `sub`
  del usuario; los permisos se resuelven por request.
- Una cuenta puede tener varios roles y hospitales. La **vista activa** se elige
  en la UI y viaja en `X-Rol-Activo: <idRol>:<idHospital|global>`.
- Ocho roles: `SUPER_ADMIN`, `HOSPITAL_ADMIN`, `MEDICO`, `ENFERMERO`,
  `FARMACEUTA`, `RECEPCIONISTA`, `AUDITOR` y `PACIENTE`, con una matriz de 44
  permisos.
- El sidebar, las rutas y los endpoints se filtran por rol + permiso; la
  autoridad final siempre es el servidor.
- El registro público crea la cuenta de paciente. Una cuenta existente también
  puede sumar el rol `PACIENTE` desde el flujo de alta.

### Turnos y agenda

- **Agenda del hospital** (`/dashboard/turnos`): calendario con turnos
  disponibles, solicitados, en espera, atendidos, cancelados y ausentes.
- **Programación**: alta de turno suelto y de tandas por rango de fechas,
  duración y días de la semana. La tanda puede quedar inactiva y publicarse
  después.
- **Gestión**: cambio de consultorio, baja masiva de turnos y publicación de
  tandas inactivas.
- **Mi agenda** (`/dashboard/mi-agenda`): vista personal del médico con sus
  turnos, pacientes asignados, pendientes de recepción y horarios libres en un
  rango de 14 días.
- **Portal**: el paciente reserva desde `Solicitar turno`, consulta y cancela
  desde `Mis turnos`, y obtiene un comprobante imprimible.
- **Máquina de estados**: `disponible → solicitado → en_espera → en_atencion →
atendido`, con salidas a `cancelado` y `ausente`.

### Recepción y sala de espera

- **Recepción** (`/dashboard/recepcion`): agenda operativa del día, búsqueda por
  DNI, recepción con tolerancia configurable por hospital y asignación manual de
  turnos libres.
- Alta rápida de personas sin cuenta y acceso al historial de visitas del
  paciente.
- **Cierre por ausencia**: un aviso detecta los turnos `solicitado` que ya
  superaron la hora de inicio más la tolerancia y permite marcarlos como
  `ausente` en lote, con confirmación e idempotencia.
- **Sala de espera** (`/dashboard/sala-espera`): cola del médico con los turnos
  del día. Permite iniciar la atención, continuarla y cancelar el turno si el
  paciente no está presente.

### Atención médica e historia clínica

- **Atención** (`/dashboard/atencion/:idTurno`): diagnóstico y observaciones,
  recetas asociadas, cierre de la consulta y creación de la visita en la misma
  transacción.
- Solo el médico asignado puede iniciar y finalizar la atención.
- **Historial clínico**: turnos y visitas, condiciones, estudios con adjuntos y
  recetas con retiros. El staff lo consulta desde la ficha del paciente y el
  paciente desde `Mi historial`.
- El acceso al historial del staff exige permiso y un turno vigente; los datos
  sensibles se redactan en la auditoría.

### Recetas y farmacia

- **Emisión**: receta individual o lote de varios fármacos para el mismo
  paciente, con dosis, unidades y vencimiento.
- **Alertas de prescripción**: condiciones del paciente y contraindicaciones
  fármaco × fármaco. El panel de contraindicaciones es simétrico: el par se lee
  y se da de baja desde cualquiera de los dos fármacos.
- **Impresión** de recetas y listados de recetas emitidas, propias y por
  hospital.
- **Farmacia** (`/dashboard/farmacia`): stock por lote con estados
  (`disponible`, `vencido`, `defectuoso`, `descartado`, `consumido`), catálogo de
  fármacos con GTIN, principios activos y excipientes.
- **Dispensación**: descuenta stock del lote elegido y valida receta vigente,
  fármaco, estado y unidades pendientes. No existe borrado manual de stock: la
  única salida es una dispensación o un cambio de estado del lote.

### Estudios y condiciones

- El paciente sube estudios con condiciones asociadas y hasta 10 adjuntos
  (PDF/JPEG/PNG, 20 MB por archivo).
- El staff los revisa en `/dashboard/estudios` y los aprueba o rechaza con
  observaciones. **Aprobar un estudio materializa la condición** en el paciente,
  que después alimenta las alertas de recetas.
- Catálogo de condiciones y contraindicaciones en
  `/dashboard/condiciones`, con búsqueda, paginación y baja lógica.

### Portal del paciente

- `Solicitar turno`: especialidad y hospital, calendario de disponibilidad y
  reserva.
- `Mis turnos`: filtros por fecha, estado y especialidad; cancelación y
  comprobante.
- `Mi historial`: visitas, condiciones, estudios y recetas de todos los
  hospitales.
- `Mis recetas`: recetas emitidas y su estado de dispensación.
- `Mis estudios`: carga de documentación con adjuntos y seguimiento de la
  verificación.

### Administración, seguridad y auditoría

- **Hospitales**: alta con CUIT validado, logo, baja/reactivación y tolerancia de
  recepción.
- **Usuarios y profesionales**: alta DNI-primero, roles y hospital, reset de
  contraseña, baja/reactivación, especialidades y matrícula.
- **Roles y permisos**: matriz editable por `SUPER_ADMIN`; el resto la consulta
  en modo lectura.
- **Pacientes**: búsqueda, paginación, ficha editable (DNI inmutable), historial,
  turnos y estudios.
- **Auditoría**: bitácora de operaciones con filtros por fecha, usuario, acción y
  módulo (incluye los eventos de IA), detalle y datos sensibles redactados.
- **Dashboard**: KPIs del sistema para `SUPER_ADMIN` global y accesos rápidos
  para cada vista.

### Configuración de la cuenta

- Perfil personal y cambio de contraseña (obligatorio cuando el usuario lo tiene
  pendiente).
- Preferencias del Hub de IA: asistente, redacción, imágenes de lotes y resumen
  clínico. Se guardan en `localStorage` por usuario.

## Hub de IA

El Hub es **opcional**: sin `GROQ_API_KEY` el servidor arranca igual y los
endpoints de IA responden `503 IA_NO_CONFIGURADA`, mientras el resto del sistema
sigue funcionando.

Regla central: **la IA propone, nunca escribe**. Ninguna feature ejecuta un alta,
una transición de estado ni un guardado; el servidor devuelve una propuesta y la
persona la aplica con un clic.

| Funcionalidad               | Dónde aparece                              | Variable de modelo     | Default               | Autorización                                      |
| --------------------------- | ------------------------------------------ | ---------------------- | --------------------- | ------------------------------------------------- |
| Asistente global            | Widget flotante del dashboard y chat       | `GROQ_MODEL`           | `openai/gpt-oss-120b` | Permisos efectivos de la vista activa             |
| Carga guiada de formularios | Dentro del asistente                       | `GROQ_MODEL`           | `openai/gpt-oss-120b` | Según el formulario y los permisos de la vista    |
| Redacción de observaciones  | Botón «Mejorar redacción» en la atención   | `GROQ_MODEL_REDACCION` | `openai/gpt-oss-20b`  | `turnos.atender` + rol `MEDICO` asignado          |
| Resumen clínico             | Bloque sobre el historial en la atención   | `GROQ_MODEL_RESUMEN`   | `openai/gpt-oss-120b` | `historial.ver` + gate de recepción del historial |
| Lectura de lotes por imagen | Alta de lote desde una foto o etiqueta GS1 | `GROQ_MODEL_VISION`    | `qwen/qwen3.8-27b`    | `lotes.recibir` + rol `FARMACEUTA` asignado       |

Detalles importantes:

- El asistente responde con rutas y campos validados contra un catálogo del
  servidor; los enlaces o valores inventados por el modelo se descartan.
- El resumen clínico se arma con el historial real del paciente y solo organiza
  lo registrado: no agrega diagnósticos, hipótesis ni recomendaciones.
- La imagen de lote se procesa en memoria y no se persiste. Entiende etiquetas
  GS1: `(02)` GTIN, `(17)` vencimiento, `(10)` lote y `(37)` unidades.
- La cuota es por usuario y se comparte entre las cuatro features. Por defecto:
  20 llamadas por hora y 100 por día.
- La auditoría guarda tarea, modelo, consumo, duración y resultado; nunca el
  prompt, la imagen ni el texto clínico.
- Referencia completa: [`docs/guias/hub-ia.md`](docs/guias/hub-ia.md).

## Datos de demostración

El seed deja una demo completa y es idempotente: se puede correr varias veces sin
duplicar filas. **No borra** lo que ya existe ni revierte estados consumidos; para
una demo repetible hay que reiniciar la base (ver más abajo).

### Usuarios

Password compartida para todas las cuentas: `CuritaDemo1234`.

| Cuenta                         | Rol              | Uso                                    |
| ------------------------------ | ---------------- | -------------------------------------- |
| `admin@curita.com`             | `SUPER_ADMIN`    | Administración global                  |
| `admin1_castro@curita.com`     | `HOSPITAL_ADMIN` | Administración del Castro              |
| `medico1_castro@curita.com`    | `MEDICO`         | Clínica médica, atención y recetas     |
| `medico2_castro@curita.com`    | `MEDICO`         | Cardiología                            |
| `medico3_castro@curita.com`    | `MEDICO`         | Pediatría                              |
| `recepcion1_castro@curita.com` | `RECEPCIONISTA`  | Recepción, turnos manuales y ausencias |
| `farmacia1_castro@curita.com`  | `FARMACEUTA`     | Stock, lotes y dispensación            |
| `enfermero1_castro@curita.com` | `ENFERMERO`      | Consulta clínica                       |
| `auditor1_castro@curita.com`   | `AUDITOR`        | Auditoría                              |
| `paciente@curita.com`          | `PACIENTE`       | Portal de Ana Destéfano (DNI 90000192) |

Los correos del personal siguen el formato `rolNum_<hospital>@curita.com` con
los slugs `castro`, `bouquet`, `heller`, `policlinico` y `almafuerte`. Los cinco
pacientes de `PACIENTES_SEED` con cuenta de portal usan la misma password.

### Qué genera el seed

- **5 hospitales** con consultorios y logos.
- **34 cuentas** (32 con hospital + `SUPER_ADMIN` global + paciente global).
- **21 pacientes**, cada uno con **1 o 2 turnos visitados**: 25 visitas en total,
  con diagnóstico, observaciones, recetas y estudios coherentes con la
  especialidad.
- **273 turnos**: 248 futuros y 25 históricos (los de las visitas).
- **28 recetas** y **26 estudios** con adjunto PDF de demostración.
- **34 fármacos**, **14 principios activos**, **9 excipientes**, **10
  condiciones**, **5 especialidades** y **14 lotes** con distintos estados.

Pacientes clave para la demo:

- **Martín Lagos** (DNI `28000001`): paciente de las recetas base, sin cuenta de
  portal.
- **Ana Destéfano** (DNI `90000192`, `paciente@curita.com`): dos visitas en el
  Castro (Clínica médica y Cardiología) y cuenta global del portal.

## Base de datos

### Scripts de Drizzle

Ejecutar desde `server/` (con `npm install` hecho y `server/.env` apuntando a
la base):

| Script                        | Qué hace                                                            |
| ----------------------------- | ------------------------------------------------------------------- |
| `npm run db:generate`         | Genera una migración a partir de los cambios en `src/db/schema/`.   |
| `npm run db:migrate`          | Aplica las migraciones pendientes.                                  |
| `npm run db:push`             | Sincroniza el schema sin migración (solo para prototipos locales).  |
| `npm run db:studio`           | Abre Drizzle Studio para inspeccionar la base.                      |
| `npm run db:seed`             | Siembra catálogo, usuarios, pacientes, turnos, visitas y actividad. |
| `npm run db:seed:super-admin` | Asegura la cuenta `SUPER_ADMIN` y su asignación global.             |
| `npm run db:migrar-logos`     | Migra logos institucionales existentes.                             |

Flujo habitual al cambiar el modelo:

```bash
# 1. Editar src/db/schema/
npm run db:generate
# 2. Revisar la migración generada en src/db/migrations/
npm run db:migrate
```

### Reiniciar la base desde cero

El seed **no limpia** tuplas de prueba ni estados consumidos. Para dejar la base
como una demo recién instalada hay que vaciarla y volver a migrar y sembrar.

> **Destructivo.** Los pasos de abajo borran turnos, visitas, recetas, estudios,
> usuarios y archivos subidos que no formen parte del seed.

#### Backup opcional antes de borrar

Si querés conservar la base actual, copiala al host antes de seguir:

```bash
docker compose exec -T db sh -c "pg_dump -U curita -d curita -Fc -f /tmp/curita-backup.dump"
docker compose cp db:/tmp/curita-backup.dump ./curita-backup.dump
```

#### Opción 1 — Borrar los volúmenes de Docker (recomendada)

Deja PostgreSQL, logos y adjuntos completamente limpios. Desde la raíz:

```bash
# 1. Bajar el stack y borrar los volúmenes (db + archivos subidos)
docker compose down -v

# 2. Levantar solo PostgreSQL
docker compose up -d db

# 3. Aplicar migraciones desde el host (usa server/.env)
cd server
npm run db:migrate
cd ..

# 4. Reconstruir y levantar API + frontend
docker compose up --build -d

# 5. Sembrar dentro del contenedor (los PDFs quedan en el volumen)
docker compose exec -T server node dist/db/seed.js
```

#### Opción 2 — Conservar el volumen y vaciar solo los esquemas

Útil si querés mantener los archivos ya subidos. Desde la raíz:

```bash
# 1. Frenar la API
docker compose stop server

# 2. Cerrar conexiones y recrear los esquemas
docker compose exec -T db psql -U curita -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='curita' AND pid <> pg_backend_pid();"
docker compose exec -T db psql -U curita -d curita -c "DROP SCHEMA IF EXISTS drizzle CASCADE;" -c "DROP SCHEMA public CASCADE;" -c "CREATE SCHEMA public;"

# 3. Migrar desde el host
cd server
npm run db:migrate
cd ..

# 4. Reconstruir la API y sembrar dentro del contenedor
docker compose build server
docker compose up -d server
docker compose exec -T server node dist/db/seed.js
```

Ajustá `curita` si tu `POSTGRES_USER` o `POSTGRES_DB` usan otro nombre.

#### Si corrés server y client con npm

```bash
# Desde la raíz
docker compose down -v
docker compose up -d db

# Desde server/
npm run db:migrate
npm run db:seed
```

En este caso los adjuntos del seed se escriben en
`server/uploads/estudios` (o en el `ESTUDIOS_DIR` configurado), no en el volumen
de Docker.

## Calidad y tests

```bash
# Server
cd server
npm run typecheck
npm run lint
npm test

# Client
cd client
npm run typecheck
npm run lint
npm run build
```

Los tests del servidor usan Vitest + Supertest y cubren servicios, rutas,
permisos, migraciones, seeds y las features de IA con un proveedor fake.

## Documentación

- Guía del sistema y guion de demo:
  [`docs/guias/guia-sistema-y-demo.md`](docs/guias/guia-sistema-y-demo.md).
- Presentación y guion de demo para exposición individual:
  [`docs/guias/presentacion-demo-curita.md`](docs/guias/presentacion-demo-curita.md).
- Hub de IA (endpoints, permisos, modelos y límites):
  [`docs/guias/hub-ia.md`](docs/guias/hub-ia.md).
- Planes de implementación: [`docs/plans/`](docs/plans/).
- Modelo de datos de referencia: [`docs/models/`](docs/models/).
- Convenciones del repo: [`AGENTS.md`](AGENTS.md).

## Convenciones

- Código e identificadores en inglés; textos de UI, documentación y nombres de
  dominio de la base en español.
- TypeScript `strict` en todo el monorepo.
- Commits con Conventional Commits (`type(scope): description`), validados por
  Husky + commitlint.
- Antes de terminar un cambio: `npm run format` en el paquete tocado.

## Licencia

MIT. Ver [`LICENSE`](LICENSE).
