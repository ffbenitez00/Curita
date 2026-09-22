# Curita

Monorepo de la aplicación Curita. Contiene el frontend web, la API y (a futuro) la app nativa.

## Stack

| Paquete  | Tecnologías                                                      |
| -------- | ---------------------------------------------------------------- |
| `client` | React 19, Vite 8, TypeScript, Tailwind CSS v4, HeroUI, Storybook |
| `server` | Node.js, Express 5, TypeScript, PostgreSQL                       |
| `native` | Expo SDK 57, React Native, HeroUI Native, Uniwind, TanStack Query |

## Estructura

```
curita/
├── client/              # Frontend (React + Vite + Storybook)
├── server/              # API (Express + TypeScript + Postgres)
├── native/              # App nativa Android (Expo + React Native)
├── docker-compose.yml   # Stack completo (db + server + client)
└── .env.example         # Variables para Docker Compose
```

## Requisitos

- [Node.js](https://nodejs.org/) 24 o superior y npm 11+
- [Docker](https://docs.docker.com/get-docker/) y Docker Compose v2+
- (Opcional) PostgreSQL local si no querés usar Docker para la base

## Opción A — Correr el proyecto individual (server, client, db)

Ideal para desarrollo con hot reload. La base se levanta con Docker y el resto con npm.

### 1. Base de datos

```bash
# Desde la raíz del repo
docker compose up -d db
```

### 2. Server

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

La API queda en http://localhost:3000. Verificá:

```bash
curl http://localhost:3000/ping    # {"message":"pong"}
curl http://localhost:3000/health  # {"status":"ok","db":"up"}
```

### 3. Client

En otra terminal:

```bash
cd client
npm install
npm run dev
```

El frontend queda en http://localhost:5173.

### 4. Storybook (opcional)

```bash
cd client
npm run storybook   # http://localhost:6006
```

### 5. App nativa (Android)

Requiere el `server` corriendo. Necesitás un emulador Android o la app Expo Go.

```bash
cd native
cp .env.example .env
npm install
npm run android
```

En el emulador, la app apunta a la API vía `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000`
(`10.0.2.2` es el `localhost` de la máquina host vista desde el emulador).

### 6. Tests y lint

```bash
cd server
npm test
npm run lint
npm run typecheck

cd ../client
npm run lint

cd ../native
npm run lint
npm run typecheck
```

## Opción B — Empaquetado con Docker

Levanta los tres servicios (Postgres + API + frontend con nginx) en contenedores.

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

```
http://localhost:8080/api/ping    ->  http://server:3000/ping
http://localhost:8080/api/health  ->  http://server:3000/health
```
