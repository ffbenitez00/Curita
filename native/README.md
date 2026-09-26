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

| Variable              | Descripción                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL` | URL base del `server`. Emulador Android: `http://10.0.2.2:3000`. Expo Go en teléfono físico: `http://<IP-LAN-de-la-máquina>:3000` |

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
│   │   ├── _layout.tsx    # Providers: GestureHandler + HeroUI + QueryClient
│   │   ├── index.tsx      # Inicio: acceso a registro/inicio de sesión + /ping
│   │   ├── auth/          # sign-up (wizard) y sign-in real (solo pacientes)
│   │   ├── (patient)/     # /portal (protegido) + guarda de paciente
│   │   └── sin-acceso.tsx # Aviso para no pacientes
│   ├── components/auth/  # Pasos, inputs, stepper del registro y SignInForm
│   ├── context/          # AuthContext + SignUpContext
│   ├── hooks/            # Mutaciones + useMe (TanStack Query)
│   ├── services/         # Llamadas HTTP a /auth/*
│   ├── lib/
│   │   ├── api.ts        # Cliente de /ping (EXPO_PUBLIC_API_URL)
│   │   ├── http.ts       # ApiError + apiFetch
│   │   ├── auth-token.ts # Token de sesión en memoria
│   │   ├── landing.ts    # esPaciente / resolveLanding
│   │   ├── validation/   # Validación de registro e inicio de sesión
│   │   └── queryClient.ts
│   ├── types/            # Tipos de API y de auth
│   └── global.css        # Tailwind + Uniwind + tokens de Curita
├── app.json              # Config de Expo (Android, cleartext en dev)
└── metro.config.js       # Uniwind
```

## Notas

- **Android y `localhost`**: el emulador accede al host mediante `10.0.2.2`.
- **HTTP en claro**: habilitado vía `expo-build-properties` (`usesCleartextTraffic`) para desarrollo.
- **Expo Go en iPhone**: Expo Go ignora los config plugins (por eso el build nativo no es
  necesario para probar). Apuntá `EXPO_PUBLIC_API_URL` a la IP LAN de tu máquina
  (`http://192.168.x.x:3000`) y asegurate de estar en la misma red Wi-Fi. iOS permite HTTP a
  IPs locales vía `NSAllowsLocalNetworking`; evitá `npx expo start --tunnel` (ATS lo bloquea).
- **Fecha de nacimiento**: usa `@react-native-community/datetimepicker` (incluido en Expo Go).
