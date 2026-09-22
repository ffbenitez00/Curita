# Curita Native

App nativa de Curita para **Android**, construida con [Expo](https://expo.dev) y
[HeroUI Native](https://heroui.com/docs/native) (React Native + [Uniwind](https://docs.uniwind.dev) / Tailwind CSS v4).

Reutiliza de `client` la identidad visual (paleta en `src/global.css`), los patrones de
acceso a datos (TanStack Query) y el contrato de la API (`src/lib/api.ts`).

## Stack

| Capa       | Tecnología                                  |
| ---------- | ------------------------------------------- |
| Runtime    | Expo SDK 57 (React Native 0.86, React 19.2) |
| Navegación | Expo Router (file-based)                    |
| UI         | HeroUI Native (`heroui-native`)             |
| Estilos    | Uniwind + Tailwind CSS v4                   |
| Data       | TanStack Query                              |

## Requisitos

- [Node.js](https://nodejs.org/) 22.13+ (recomendado 24)
- Para el emulador: [Android Studio](https://developer.android.com/studio) con un AVD, o la app
  [Expo Go](https://expo.dev/go) en un dispositivo físico
- (Opcional) JDK 17 y `ANDROID_HOME` configurado para builds nativos locales (`expo run:android`)

## Configuración

```bash
cd native
cp .env.example .env
npm install
```

Variables de entorno (prefijo `EXPO_PUBLIC_`, expuestas al bundle):

| Variable              | Descripción                                                            |
| --------------------- | ---------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL` | URL base del `server`. En emulador Android usar `http://10.0.2.2:3000` |

## Correr la app

Levantá primero la API desde la raíz del repo (`docker compose up -d db` + `cd server && npm run dev`).

```bash
cd native
npm run android   # abre en el emulador/dispositivo Android
npm run start     # inicia Metro y muestra las opciones
```

## Scripts

| Script                 | Descripción                    |
| ---------------------- | ------------------------------ |
| `npm run start`        | Inicia Metro                   |
| `npm run android`      | Inicia Metro y abre en Android |
| `npm run lint`         | ESLint                         |
| `npm run lint:fix`     | ESLint con `--fix`             |
| `npm run typecheck`    | TypeScript (`tsc --noEmit`)    |
| `npm run format`       | Prettier (write)               |
| `npm run format:check` | Prettier (check)               |

## Estructura

```
native/
├── src/
│   ├── app/              # Rutas de Expo Router
│   │   ├── _layout.tsx   # Providers: GestureHandler + HeroUI + QueryClient
│   │   └── index.tsx     # Pantalla /ping
│   ├── lib/
│   │   ├── api.ts        # Cliente de la API (EXPO_PUBLIC_API_URL)
│   │   └── queryClient.ts
│   └── global.css        # Tailwind + Uniwind + tokens de Curita
├── app.json              # Config de Expo (Android, cleartext en dev)
└── metro.config.js       # Uniwind
```

## Notas

- **Android y `localhost`**: el emulador accede al host mediante `10.0.2.2`.
- **HTTP en claro**: habilitado vía `expo-build-properties` (`usesCleartextTraffic`) para desarrollo.
