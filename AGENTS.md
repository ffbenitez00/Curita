# AGENTS.md — Curita

Curita is a monorepo for hospitals. It ships a web
frontend, an HTTP API and an Android app that share the same API contract and visual identity.

## Repo layout

| Path                 | Description                         |
| -------------------- | ----------------------------------- |
| `client/`            | Web frontend (React SPA)            |
| `server/`            | HTTP API                            |
| `native/`            | Android app (Expo / React Native)   |
| `docs/models/`       | Reference SQL data model (Mer)      |
| `docs/specs/`        | Feature specs                       |
| `docs/plans/`        | Implementation plans                |
| `docs/flows/`        | Mermaid process flow diagrams       |
| `docker-compose.yml` | Full stack (db + server + client)   |
| `.husky/`            | Git hooks (lint-staged, commitlint) |

## Tech per package

| Package  | Stack                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------- |
| `client` | React 19, Vite 8, TypeScript, Tailwind CSS v4, HeroUI v3, TanStack Query, React Router, Storybook 10 |
| `server` | Node.js, Express 5, TypeScript (ESM), Drizzle ORM, PostgreSQL 17, Vitest                             |
| `native` | Expo SDK 57, React Native 0.86, Expo Router, HeroUI Native, Uniwind + Tailwind v4, TanStack Query    |

## Commands

Run from each package directory (`npm install` first).

| Package  | Dev / build                         | Quality                                                           |
| -------- | ----------------------------------- | ----------------------------------------------------------------- |
| `client` | `npm run dev` / `npm run build`     | `npm run lint`, `npm run format`, `npm run storybook`             |
| `server` | `npm run dev` / `npm run build`     | `npm test`, `npm run lint`, `npm run typecheck`, `npm run format` |
| `native` | `npm run start` / `npm run android` | `npm run lint`, `npm run typecheck`, `npm run format`             |

Server DB (Drizzle): `npm run db:generate`, `db:migrate`, `db:push`, `db:studio`.

Docker (from repo root): `docker compose up --build -d` (full stack) or
`docker compose up -d db` (only Postgres for local dev).

## Conventions

### Language & style

- Code identifiers in English. UI copy, docs, comments and DB domain names in Spanish.
- TypeScript `strict` everywhere.
- ESM: relative imports in `server` and `native` use the `.js` extension (`NodeNext` / bundler).
- Path alias `@/*` → `src/*` in `client` and `native`.
- Prettier: single quotes, semicolons, trailing commas. Tailwind class sorting via
  `prettier-plugin-tailwindcss` in `client`/`native`. Run `npm run format` before finishing.

### Architecture (layered) — server

Target layering for all **new** server code:

```
routes → controllers → services → repositories → db
```

- `routes`: HTTP wiring only (paths, middleware, controller binding).
- `controllers`: parse request, call a service, shape the response. No business logic, no DB.
- `services`: business rules. Depend on repositories, never on Express.
- `repositories`: DB access only, via Drizzle. No HTTP concerns.
- `schemas`: request/response validation. `middleware`: cross-cutting concerns.
- `db/schema`: Drizzle table definitions. `config`: env and configuration.
- Dependencies flow inward; never import Express in `services`/`repositories`.
- One module per domain (`usuario`, `paciente`, `hospital`, …).

### Architecture — client / native

- `client` usa arquitectura por capas, con dependencias hacia adentro:
  `routes → pages → context / hooks → services → lib`. `components` (presentacional) y
  `types` (solo tipos) se consumen desde las capas de arriba.

  | Carpeta          | Responsabilidad                                          |
  | ---------------- | -------------------------------------------------------- |
  | `src/routes`     | Definición de rutas (React Router).                      |
  | `src/pages`      | Composición de pantallas por ruta.                       |
  | `src/components` | Componentes presentacionales (reciben props, sin fetch). |
  | `src/context`    | Estado compartido de features (Context + Provider).      |
  | `src/hooks`      | Side effects y data fetching (TanStack Query).           |
  | `src/services`   | Llamadas HTTP a la API.                                  |
  | `src/types`      | Tipos e interfaces TypeScript (sin runtime).             |
  | `src/lib`        | Primitivas (`http.ts`, `queryClient.ts`, validaciones).  |
  | `src/stories`    | Storybook.                                               |

  Reglas: `components`/`pages` no llaman `fetch` directamente; `services` es el único
  acceso HTTP; los `types` no contienen runtime. Data fetching con TanStack Query en
  `hooks`.

- `native`: file-based routes in `src/app` (Expo Router), shared logic in `src/lib`, styles
  in `src/global.css`.

### Commits & hooks

- Conventional Commits enforced by commitlint. Format: `type(scope): description`.
- Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `style`, `perf`, `ci`, `build`.
- Scope: package (`client`, `server`, `native`, `repo`) or domain (e.g. `models`).
- Commits and branch names in English; branches use `feat/<topic>`.
- Husky: `pre-commit` runs lint-staged (ESLint `--fix` + Prettier on staged files);
  `commit-msg` runs commitlint.

### Database

- Source of truth: Drizzle schema in `server/src/db/schema/` and migrations in
  `server/src/db/migrations/`. `docs/models/` is reference documentation only.
- PostgreSQL 17. Table/column names `snake_case`, singular, in Spanish.
- PK: `uuid PRIMARY KEY DEFAULT gen_random_uuid()` (`defaultRandom()`).
- Timestamps: `fecha_alta` / `fecha_actualizacion` as `timestamptz NOT NULL DEFAULT now()`.
- Soft delete: `fecha_baja timestamptz` (null = active).
- Schema workflow: edit schema → `db:generate` → review migration → `db:migrate`.
  Never edit migrations that were already applied.

### Testing

- `server`: Vitest + supertest, tests in `tests/**/*.test.ts` (`npm test`).
- `client`: Storybook stories for component checks.
- `native`: rely on `lint` + `typecheck`.
