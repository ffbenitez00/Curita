# 004 — Registro de usuario en la app nativa (sign-up native)

## Contexto

Curita es un monorepo con frontend web (`client`), API HTTP (`server`) y app
nativa (`native`) que comparten contrato de API e identidad visual. La historia
001 implementó el alta de cuenta (`POST /auth/sign-up` y `POST /auth/availability`)
y su wizard en el `client`. La app `native` (Expo / React Native) todavía no
implementa autenticación: solo cuenta con una pantalla de prueba contra `/ping`.

Esta spec cubre la implementación del **registro de usuario en `native`**,
replicando el flujo y las validaciones de 001, ahora sobre Expo Router y HeroUI
Native. **No modifica el `server`** (los endpoints ya existen) ni el esquema de
base de datos.

## Objetivo

Permitir que una persona sin cuenta se registre desde la app nativa mediante un
onboarding de tres pasos (datos personales → datos de acceso → confirmación),
consumiendo la misma API que el frontend web y mostrando el resultado del alta.

## Historia de usuario

> **Como** persona que aún no posee una cuenta y usa la app nativa,
> **quiero** registrarme mediante un onboarding ingresando mis datos personales
> y credenciales,
> **para** crear mi cuenta de usuario y posteriormente poder iniciar sesión.

## Alcance

**Incluido**

- Wizard de registro de 3 pasos en la ruta `/auth/sign-up` de `native`.
- Pantalla placeholder `/auth/sign-in` en `native` (sin login real).
- Acceso al registro desde la pantalla de inicio.
- Validaciones de datos obligatorios, formato y disponibilidad (documento y
  correo) reutilizando el contrato de la API.
- Consumo de `POST /auth/availability` y `POST /auth/sign-up` vía una primitiva
  HTTP propia de `native` (`EXPO_PUBLIC_API_URL`).
- Selector de fecha nativo para la fecha de nacimiento.

**Fuera de alcance (non-goals)**

- Inicio de sesión, emisión/almacenamiento de JWT, sesión y guards (historia
  nativa posterior).
- Recuperación de contraseña, verificación de correo, roles/permisos y alta de
  `paciente`.
- Cambios en `server`, esquema o migraciones.
- Tests automatizados en `native` (se verifica con `lint` + `typecheck` y prueba
  manual en Expo Go).

## Criterios de aceptación

### CA01 — Acceso al registro

- La pantalla de inicio debe ofrecer una opción para registrarse.
- La opción debe navegar a `/auth/sign-up`.

### CA02 — Datos personales

- Se debe poder ingresar nombre, apellido, número de documento, fecha de
  nacimiento, sexo, teléfono y domicilio.
- Todos los campos son obligatorios y deben validarse en formato/restricciones.

### CA03 — Datos de acceso

- Se debe poder ingresar correo, contraseña y su confirmación.
- La contraseña debe poder ocultarse/mostrarse.
- Se debe validar que ambas contraseñas coincidan.

### CA04 — Validación de documento existente

- Al completar el paso 1 se verifica la disponibilidad del documento
  (`POST /auth/availability`); si ya existe, se muestra el error en el campo y
  no se avanza.

### CA05 — Validación de cuenta existente

- Al completar el paso 2 se verifica la disponibilidad del correo; si ya está
  registrado, se muestra el error en el campo y no se avanza.

### CA06 — Onboarding por pasos

- El registro es un flujo de pasos; no se avanza con errores de validación en el
  paso actual.
- Cada avance incluye su chequeo de unicidad (documento en el paso 1, correo en
  el paso 2).

### CA07 — Confirmación

- Antes de completar se muestra un resumen de los datos (sin contraseñas).
- El usuario puede confirmar el registro.

### CA08 — Registro exitoso

- Con un registro válido se informa que la cuenta fue creada.
- Se ofrece continuar hacia `/auth/sign-in` (placeholder).

### CA09 — Errores

- Un error de validación (`400`) se mapea a los campos del paso correspondiente.
- Un duplicado (`409`) se informa sin exponer datos sensibles.
- Un error inesperado (`500` o red) muestra un mensaje genérico.

## Arquitectura — native

Se espeja la arquitectura por capas del `client`:

```
native/src/
  app/
    _layout.tsx                 # providers existentes
    index.tsx                   # inicio + acceso a "Crear cuenta"
    auth/sign-up.tsx            # wizard (ruta)
    auth/sign-in.tsx            # placeholder
  components/auth/
    SignUpStepper.tsx           # indicador de pasos
    PersonalDataStep.tsx        # paso 1
    AccessDataStep.tsx          # paso 2
    ConfirmationStep.tsx        # paso 3 (resumen + confirmar)
    PasswordField.tsx           # input con ver/ocultar
    DateField.tsx               # DateTimePicker nativo -> YYYY-MM-DD
  context/SignUpContext.tsx      # estado del wizard, validación y submit
  hooks/
    useSignUp.ts                # mutación de sign-up
    useCheckAvailability.ts     # mutación de availability
  services/auth.service.ts      # llamadas HTTP /auth/*
  lib/
    http.ts                     # ApiError + apiFetch (EXPO_PUBLIC_API_URL)
    validation/signUp.ts        # validación por paso
    api.ts                      # /ping existente
  types/
    api.ts                      # envelope de error
    auth.ts                     # contrato de registro + tipos de formulario
```

Reglas: los `components`/`pages` no llaman `fetch` directo; `services` es el
único acceso HTTP; los `types` no contienen runtime. Estado y side effects viven
en `context`/`hooks` con TanStack Query.

### Diferencias respecto del `client`

- La base URL es absoluta (`EXPO_PUBLIC_API_URL`); no hay proxy `/api`.
- `type="date"` y `RadioGroup` web se reemplazan por `DateTimePicker` nativo y
  `RadioGroup` de HeroUI Native.
- Se usa `KeyboardAvoidingView` + `ScrollView` y `keyboardType` adecuado por
  campo.
- No hay Storybook ni `role="alert"` (se usa `Text`).

## Contrato de API (reutilizado)

- `POST /auth/availability` → `{ numeroDocumentoDisponible? , emailDisponible? }`.
- `POST /auth/sign-up` → `201` con datos públicos; `400 VALIDATION_ERROR`
  (`details` por campo); `409 DOCUMENT_ALREADY_REGISTERED` /
  `EMAIL_ALREADY_REGISTERED`; `500 INTERNAL_ERROR`.

El envelope de error es `{ "error": { "code", "message", "details?" } }`.

## Reglas de validación

Idénticas a 001: letras y espacios (con acentos) para nombre/apellido; documento
de 8 dígitos; fecha ISO válida y no futura; sexo en
`Masculino | Femenino | Otro`; teléfono 1–20 con `+ - ( )`; domicilio 1–255;
email válido 1–255; contraseña 8–128 y confirmación coincidente.

## Configuración de desarrollo

- `EXPO_PUBLIC_API_URL` debe apuntar al `server` accesible desde el dispositivo:
  - Emulador Android: `http://10.0.2.2:3000`.
  - Expo Go en iPhone/Android físico: `http://<IP-LAN-de-la-máquina>:3000`.
- En iOS, Expo Go permite HTTP a la IP local (`NSAllowsLocalNetworking`); evitar
  `--tunnel` (ATS lo bloquea).

## Testing

- `native`: `npm run lint`, `npm run typecheck`, `npm run format:check`.
- Prueba manual en Expo Go (iPhone y/o emulador Android) contra el `server`
  local: validaciones por paso, documento/correo duplicados, alta exitosa y
  error de red.

## Dependencias nuevas

- `@react-native-community/datetimepicker` (incluida en Expo Go, SDK 57).

## Trazabilidad CA ↔ artefactos

| CA   | Artefacto                                                        |
| ---- | ---------------------------------------------------------------- |
| CA01 | `app/index.tsx` + ruta `/auth/sign-up`                            |
| CA02 | `PersonalDataStep` + `validatePersonalData`                      |
| CA03 | `AccessDataStep` + `PasswordField` + `validateAccessData`        |
| CA04 | `useCheckAvailability` (documento) al avanzar el paso 1          |
| CA05 | `useCheckAvailability` (correo) al avanzar el paso 2             |
| CA06 | `SignUpContext` (validación y avance por paso)                   |
| CA07 | `ConfirmationStep` (resumen + confirmar)                         |
| CA08 | `useSignUp` + pantalla de éxito → `/auth/sign-in`                |
| CA09 | `lib/http.ts` (`ApiError`) + mapeo 400/409/500 en `SignUpContext` |
