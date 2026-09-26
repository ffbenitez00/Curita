# Registro de usuario en native (sign-up native) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar el wizard de registro de 3 pasos en la app nativa (`native`), consumiendo `POST /auth/availability` y `POST /auth/sign-up` ya existentes en el `server`, con paridad funcional respecto del `client` (historia 001).

**Architecture:** Se espeja la arquitectura por capas del `client` (`routes → components/context/hooks → services → lib`). El wizard vive en la ruta `/auth/sign-up` de Expo Router; el estado y la validación se concentran en `SignUpContext` y `lib/validation/signUp.ts`; la única capa que hace HTTP es `services`, sobre la primitiva `lib/http.ts` (base URL `EXPO_PUBLIC_API_URL`). Los inputs nativos usan HeroUI Native y `@react-native-community/datetimepicker` para la fecha.

**Tech Stack:** Expo SDK 57, React Native 0.86, Expo Router, HeroUI Native, Uniwind + Tailwind v4, TanStack Query, `@react-native-community/datetimepicker`.

**Spec:** `docs/specs/004-sign-up-native.md`

## Global Constraints

- TypeScript `strict`; alias `@/*` → `src/*`.
- Code identifiers en inglés; copy, docs y comentarios en español.
- Prettier: single quotes, semicolons, trailing commas, printWidth 100. Correr `npm run format`.
- `services` es el único acceso HTTP; `components` no llaman `fetch`.
- No hay runner de tests en `native`: verificar con `npm run lint` + `npm run typecheck` y prueba manual en Expo Go.
- Contraseñas nunca se loguean ni se persisten.
- No se modifica `server` ni el esquema.
- Commits Conventional Commits (scope `native`) — **en esta ejecución no se commitea**; revisión manual del usuario.

## Review Focus

- **Paridad de validaciones:** los mensajes y reglas deben coincidir con `client/src/lib/validation/signUp.ts` (incluido el documento de exactamente 8 dígitos).
- **Mapeo de errores:** `400 VALIDATION_ERROR` se reparte entre paso 1 y 2 según el campo; `409` de documento/correo vuelve al paso correspondiente; `500`/red muestran mensaje genérico.
- **Fecha de nacimiento:** se envía como `YYYY-MM-DD` sin corrimiento por zona horaria y no puede ser futura.
- **Base URL nativa:** toda llamada usa `EXPO_PUBLIC_API_URL` (sin proxy `/api`).

---

### Task 1: Primitiva HTTP, tipos y validación

**Files:**

- Create: `native/src/types/api.ts`
- Create: `native/src/types/auth.ts`
- Create: `native/src/lib/http.ts`
- Create: `native/src/lib/validation/signUp.ts`

**Interfaces:**

- Produces: `ApiErrorDetail`, `ApiErrorBody`; `Sexo`, `SignUpRequest`, `SignUpResponse`, `AvailabilityRequest`, `AvailabilityResponse`, `PersonalData`, `AccessData`, `FieldErrors<T>`; `ApiError`, `apiFetch<T>`; `validatePersonalData`, `validateAccessData`.

- [ ] **Step 1:** Crear `types/api.ts` con el envelope de error (`ApiErrorDetail`, `ApiErrorBody`).
- [ ] **Step 2:** Crear `types/auth.ts` con el contrato de la API y los tipos de formulario.
- [ ] **Step 3:** Crear `lib/http.ts` con `ApiError` y `apiFetch` sobre `EXPO_PUBLIC_API_URL`.
- [ ] **Step 4:** Crear `lib/validation/signUp.ts` portando las reglas del `client`.
- [ ] **Step 5:** `npm run typecheck` (en `native/`). Expected: PASS.

### Task 2: Servicio y hooks

**Files:**

- Create: `native/src/services/auth.service.ts`
- Create: `native/src/hooks/useSignUp.ts`
- Create: `native/src/hooks/useCheckAvailability.ts`

**Interfaces:**

- Consumes: `apiFetch`, tipos de `@/types/auth`.
- Produces: `signUp`, `checkAvailability`; `useSignUp()`, `useCheckAvailability()`.

- [ ] **Step 1:** Implementar `auth.service.ts` (`signUp`, `checkAvailability`).
- [ ] **Step 2:** Implementar los hooks como `useMutation` de TanStack Query.
- [ ] **Step 3:** `npm run typecheck`. Expected: PASS.

### Task 3: Componentes del wizard

**Files:**

- Create: `native/src/components/auth/LabeledInput.tsx`
- Create: `native/src/components/auth/PasswordField.tsx`
- Create: `native/src/components/auth/DateField.tsx`
- Create: `native/src/components/auth/SignUpStepper.tsx`
- Create: `native/src/components/auth/PersonalDataStep.tsx`
- Create: `native/src/components/auth/AccessDataStep.tsx`
- Create: `native/src/components/auth/ConfirmationStep.tsx`

**Interfaces:**

- Consumes: `FieldErrors`, `PersonalData`, `AccessData`, `Sexo`.
- Produces: componentes presentacionales del wizard.

- [ ] **Step 1:** `LabeledInput` (TextField + Label + Input + Description + FieldError).
- [ ] **Step 2:** `PasswordField` (secureTextEntry + ver/ocultar).
- [ ] **Step 3:** `DateField` (DateTimePicker, valor `YYYY-MM-DD`, máximo hoy).
- [ ] **Step 4:** `SignUpStepper` (3 pasos con estados completed/current/upcoming).
- [ ] **Step 5:** `PersonalDataStep`, `AccessDataStep`, `ConfirmationStep`.
- [ ] **Step 6:** `npm run typecheck`. Expected: PASS.

### Task 4: Contexto del wizard

**Files:**

- Create: `native/src/context/SignUpContext.tsx`

**Interfaces:**

- Consumes: `useSignUp`, `useCheckAvailability`, validaciones, `ApiError`, tipos.
- Produces: `SignUpProvider`, `useSignUpContext` con `step`, `direction`, `personal`, `access`, errores, `isSubmitting`, `isChecking`, setters, `goNext`, `goBack`, `confirm`.

- [ ] **Step 1:** Portar `SignUpContext` del `client` (disponibilidad al avanzar; mapeo 400/409/500).
- [ ] **Step 2:** `npm run typecheck`. Expected: PASS.

### Task 5: Rutas y navegación

**Files:**

- Create: `native/src/app/auth/sign-up.tsx`
- Create: `native/src/app/auth/sign-in.tsx`
- Modify: `native/src/app/index.tsx` (acceso a "Crear cuenta" / "Iniciar sesión")
- Modify: `native/src/app/_layout.tsx` (SafeAreaProvider)

- [ ] **Step 1:** `sign-up.tsx` con el wizard (pasos + éxito → `/auth/sign-in`).
- [ ] **Step 2:** `sign-in.tsx` placeholder con vuelta al inicio.
- [ ] **Step 3:** Acceso al registro desde el inicio.
- [ ] **Step 4:** `npm run typecheck`. Expected: PASS.

### Task 6: Configuración y verificación

**Files:**

- Modify: `native/.env.example`
- Modify: `native/README.md`

- [ ] **Step 1:** Documentar `EXPO_PUBLIC_API_URL` para Expo Go/iPhone (IP LAN) además de Android.
- [ ] **Step 2:** `npm run lint && npm run typecheck && npm run format:check`. Expected: PASS.
- [ ] **Step 3:** Arrancar Metro (`npm run start`) y escanear el QR con Expo Go.
- [ ] **Step 4:** Checklist manual E2E: validaciones por paso, documento/email duplicados, alta exitosa, error de red.
