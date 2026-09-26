# Inicio de sesión en native (sign-in native, solo pacientes) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar el inicio de sesión real en la app nativa (`native`), consumiendo `POST /auth/sign-in` y `GET /auth/me` ya existentes en el `server`, con sesión en memoria, guarda de paciente y único portal `/portal`.

**Architecture:** Se espeja la arquitectura por capas del `client` (`routes → components/context/hooks → services → lib`). El estado de sesión vive en `AuthContext`; la validación en `lib/validation/signIn.ts`; la única capa que hace HTTP es `services`, sobre `lib/http.ts` (base URL `EXPO_PUBLIC_API_URL`). El token se guarda en memoria (`lib/auth-token.ts`), lo que permite una inyección síncrona de `Authorization: Bearer`. El ruteo usa Expo Router con guardas `<Redirect />` y un grupo `(patient)` para `/portal`.

**Tech Stack:** Expo SDK 57, React Native 0.86, Expo Router, HeroUI Native, Uniwind + Tailwind v4, TanStack Query. Sin dependencias nuevas.

**Spec:** `docs/specs/005-sign-in-native.md`

## Global Constraints

- TypeScript `strict`; alias `@/*` → `src/*`.
- Code identifiers en inglés; copy, docs y comentarios en español.
- Prettier: single quotes, semicolons, trailing commas, printWidth 100. Correr `npm run format`.
- `services` es el único acceso HTTP; `components` no llaman `fetch`.
- No hay runner de tests en `native`: verificar con `npm run lint` + `npm run typecheck` y prueba manual en Expo Go.
- Contraseñas nunca se loguean ni se persisten.
- El token se almacena solo en memoria; no agregar dependencias de storage.
- No se modifica `server` ni el esquema.
- App solo para pacientes: el único área protegida es `/portal`.
- Commits Conventional Commits (scope `native`) — **en esta ejecución no se commitea**; revisión manual del usuario.

## Review Focus

- **Rechazo de no pacientes:** tras `GET /auth/me`, un usuario sin rol global `PACIENTE` no debe conservar token ni sesión; debe terminar en `/sin-acceso`.
- **Inyección del token:** `apiFetch` debe enviar `Authorization: Bearer` solo cuando hay token, y nunca filtrarlo en errores ni logs.
- **Manejo global del 401:** cualquier `UNAUTHENTICATED` (query o mutación) debe limpiar sesión y permitir que la guarda redirija a `/auth/sign-in`.
- **Protección de `/portal`:** la guarda debe cubrir navegación directa y estado `loading` sin renderizar contenido protegido.
- **Mensaje de credenciales:** debe ser genérico y no distinguir correo inexistente, contraseña incorrecta ni cuenta inactiva.
- **Sesión en memoria:** iniciar la app no debe requerir bootstrap asíncrono ni dejar `status` colgado en `loading`.

---

### Task 1: Tipos de sesión, token en memoria e inyección HTTP

**Files:**

- Modify: `native/src/types/auth.ts`
- Create: `native/src/lib/auth-token.ts`
- Modify: `native/src/lib/http.ts`

**Interfaces:**

- Produces: `SignInRequest`, `SignInResponse`, `Session`, `SessionRol`, `SessionHospital`; `getToken(): string | null`, `setToken(token: string): void`, `clearToken(): void`; `apiFetch<T>` con `Authorization`.

- [ ] **Step 1:** Agregar a `types/auth.ts` los tipos del contrato de sesión:

```ts
export type SignInRequest = {
  email: string;
  password: string;
};

export type SignInResponse = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};

export type SessionRol = {
  id: string;
  nombre: string;
  idHospital: string | null;
};

export type SessionHospital = {
  id: string;
  nombre: string;
  roles: string[];
};

export type Session = {
  usuario: { id: string; personaId: string };
  persona: { id: string; nombre: string; apellido: string; email: string | null };
  roles: SessionRol[];
  permisos: string[];
  hospitales: SessionHospital[];
};
```

- [ ] **Step 2:** Crear `lib/auth-token.ts` con el store en memoria:

```ts
let token: string | null = null;

export function getToken(): string | null {
  return token;
}

export function setToken(next: string): void {
  token = next;
}

export function clearToken(): void {
  token = null;
}
```

- [ ] **Step 3:** Modificar `lib/http.ts` para inyectar el Bearer. Importar `getToken` y agregar el header antes del `fetch`:

```ts
import { getToken } from '@/lib/auth-token';
import type { ApiErrorBody, ApiErrorDetail } from '@/types/api';

const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000';

// ... ApiError sin cambios ...

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const body = (await response.json()) as T | ApiErrorBody;

  if (!response.ok) {
    const error = (body as ApiErrorBody).error;
    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL_ERROR',
      error?.message ?? 'No se pudo completar la operación.',
      error?.details ?? [],
    );
  }

  return body as T;
}
```

- [ ] **Step 4:** Verificar. Run: `cd native && npm run typecheck`. Expected: PASS.

### Task 2: Validación de credenciales y resolución de landing

**Files:**

- Create: `native/src/lib/validation/signIn.ts`
- Create: `native/src/lib/landing.ts`

**Interfaces:**

- Consumes: `EMAIL_PATTERN` de `@/lib/validation/signUp`; `SignInRequest`, `FieldErrors`, `Session`.
- Produces: `validateSignIn(values): FieldErrors<SignInRequest>`; `esPaciente(session): boolean`, `PatientLanding = '/portal' | '/sin-acceso'`, `resolveLanding(session): PatientLanding`.

- [ ] **Step 1:** Crear `lib/validation/signIn.ts`:

```ts
import { EMAIL_PATTERN } from '@/lib/validation/signUp';
import type { FieldErrors, SignInRequest } from '@/types/auth';

export function validateSignIn(values: SignInRequest): FieldErrors<SignInRequest> {
  const errors: FieldErrors<SignInRequest> = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Ingresá tu correo electrónico.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Ingresá un correo válido.';
  }

  if (!values.password) {
    errors.password = 'Ingresá tu contraseña.';
  }

  return errors;
}
```

- [ ] **Step 2:** Crear `lib/landing.ts` (solo pacientes; sin áreas de staff):

```ts
import type { Session } from '@/types/auth';

export function esPaciente(session: Session): boolean {
  return session.roles.some(
    (rol) => rol.idHospital === null && rol.nombre === 'PACIENTE',
  );
}

export type PatientLanding = '/portal' | '/sin-acceso';

export function resolveLanding(session: Session): PatientLanding {
  return esPaciente(session) ? '/portal' : '/sin-acceso';
}
```

- [ ] **Step 3:** Verificar. Run: `cd native && npm run typecheck`. Expected: PASS.

### Task 3: Servicio y hook de sesión

**Files:**

- Modify: `native/src/services/auth.service.ts`
- Create: `native/src/hooks/useMe.ts`

**Interfaces:**

- Consumes: `apiFetch`; `SignInRequest`, `SignInResponse`, `Session`.
- Produces: `signIn(payload): Promise<SignInResponse>`, `getMe(): Promise<Session>`; `useMe(enabled: boolean)`.

- [ ] **Step 1:** Agregar a `services/auth.service.ts` (mantener `signUp`/`checkAvailability`):

```ts
import type {
  AvailabilityRequest,
  AvailabilityResponse,
  Session,
  SignInRequest,
  SignInResponse,
  SignUpRequest,
  SignUpResponse,
} from '@/types/auth';

export function signIn(payload: SignInRequest): Promise<SignInResponse> {
  return apiFetch<SignInResponse>('/auth/sign-in', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getMe(): Promise<Session> {
  return apiFetch<Session>('/auth/me');
}
```

- [ ] **Step 2:** Crear `hooks/useMe.ts`:

```ts
import { useQuery } from '@tanstack/react-query';

import { getMe } from '@/services/auth.service';
import type { Session } from '@/types/auth';

export function useMe(enabled: boolean) {
  return useQuery<Session, Error>({
    queryKey: ['auth', 'me'],
    queryFn: getMe,
    enabled,
    retry: false,
  });
}
```

- [ ] **Step 3:** Verificar. Run: `cd native && npm run typecheck`. Expected: PASS.

### Task 4: AuthContext y montaje en el layout raíz

**Files:**

- Create: `native/src/context/AuthContext.tsx`
- Modify: `native/src/app/_layout.tsx`

**Interfaces:**

- Consumes: `useMe`, `getToken`/`setToken`/`clearToken`, `ApiError`, `signIn`/`getMe` del service.
- Produces: `AuthProvider`, `useAuth()` con `{ status, session, signIn, signOut }`.

- [ ] **Step 1:** Crear `context/AuthContext.tsx` (espeja el `client`, sin persistencia):

```tsx
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useMe } from '@/hooks/useMe';
import { clearToken, getToken, setToken } from '@/lib/auth-token';
import { ApiError } from '@/lib/http';
import { getMe, signIn as signInRequest } from '@/services/auth.service';
import type { Session, SignInRequest } from '@/types/auth';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  signIn: (input: SignInRequest) => Promise<Session>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState(() => getToken() !== null);
  const meQuery = useMe(hasToken);

  const signOut = useCallback(() => {
    clearToken();
    setHasToken(false);
    queryClient.removeQueries({ queryKey: ['auth', 'me'] });
  }, [queryClient]);

  useEffect(() => {
    const handleError = (error: unknown) => {
      if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
        signOut();
      }
    };

    const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
      handleError(event.query.state.error);
    });

    const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
      handleError(event.mutation?.state.error);
    });

    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient, signOut]);

  const signIn = useCallback(
    async (input: SignInRequest) => {
      const { accessToken } = await signInRequest(input);
      setToken(accessToken);
      setHasToken(true);
      return queryClient.fetchQuery({
        queryKey: ['auth', 'me'],
        queryFn: getMe,
      });
    },
    [queryClient],
  );

  const session = meQuery.data ?? null;
  const status: AuthStatus = !hasToken
    ? 'unauthenticated'
    : meQuery.isPending
      ? 'loading'
      : session
        ? 'authenticated'
        : 'unauthenticated';

  const value = useMemo<AuthContextValue>(
    () => ({ status, session, signIn, signOut }),
    [status, session, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }
  return context;
}
```

- [ ] **Step 2:** Montar `AuthProvider` dentro de `QueryClientProvider` en `app/_layout.tsx`:

```tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { HeroUINativeProvider } from 'heroui-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '@/context/AuthContext';
import { queryClient } from '@/lib/queryClient';

import '../global.css';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <HeroUINativeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <Stack screenOptions={{ headerShown: false }} />
            </AuthProvider>
          </QueryClientProvider>
        </HeroUINativeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
```

- [ ] **Step 3:** Verificar. Run: `cd native && npm run typecheck && npm run lint`. Expected: PASS.

### Task 5: Formulario, pantalla de inicio de sesión y guarda de invitado

**Files:**

- Create: `native/src/components/auth/SignInForm.tsx`
- Modify: `native/src/app/auth/sign-in.tsx`
- Create: `native/src/app/auth/_layout.tsx`

**Interfaces:**

- Consumes: `LabeledInput`, `PasswordField`, `useAuth`, `validateSignIn`, `esPaciente`, `ApiError`.
- Produces: `SignInForm` (presentacional); pantalla `/auth/sign-in`; guarda de invitado en `auth/_layout.tsx`.

- [ ] **Step 1:** Crear `components/auth/SignInForm.tsx`:

```tsx
import { Button, Spinner } from 'heroui-native';
import { Text, View } from 'react-native';

import { LabeledInput } from '@/components/auth/LabeledInput';
import { PasswordField } from '@/components/auth/PasswordField';
import type { FieldErrors, SignInRequest } from '@/types/auth';

type Props = {
  values: SignInRequest;
  errors: FieldErrors<SignInRequest>;
  serverError: string | null;
  isSubmitting: boolean;
  onChange: (field: keyof SignInRequest, value: string) => void;
  onSubmit: () => void;
};

export function SignInForm({
  values,
  errors,
  serverError,
  isSubmitting,
  onChange,
  onSubmit,
}: Props) {
  return (
    <View className="gap-4">
      {serverError ? (
        <Text className="rounded-md bg-red-50 p-3 text-sm text-red-600">{serverError}</Text>
      ) : null}

      <LabeledInput
        label="Correo electrónico"
        value={values.email}
        error={errors.email}
        placeholder="tu@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        onChange={(value) => onChange('email', value)}
      />

      <PasswordField
        label="Contraseña"
        value={values.password}
        error={errors.password}
        onChange={(value) => onChange('password', value)}
      />

      <Button variant="primary" isDisabled={isSubmitting} onPress={onSubmit}>
        {isSubmitting ? (
          <>
            <Spinner size="sm" />
            <Button.Label>Ingresando…</Button.Label>
          </>
        ) : (
          <Button.Label>Iniciar sesión</Button.Label>
        )}
      </Button>
    </View>
  );
}
```

- [ ] **Step 2:** Reemplazar `app/auth/sign-in.tsx` por la pantalla real:

```tsx
import { Button, Card } from 'heroui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { SignInForm } from '@/components/auth/SignInForm';
import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/http';
import { esPaciente } from '@/lib/landing';
import { validateSignIn } from '@/lib/validation/signIn';
import type { FieldErrors, SignInRequest } from '@/types/auth';

const EMPTY: SignInRequest = { email: '', password: '' };

export default function SignInScreen() {
  const router = useRouter();
  const { signIn, signOut } = useAuth();
  const [values, setValues] = useState<SignInRequest>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<SignInRequest>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onChange = (field: keyof SignInRequest, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (previous[field] === undefined) {
        return previous;
      }
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setServerError(null);
  };

  const onSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    const validation = validateSignIn(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await signIn(values);
      if (esPaciente(session)) {
        router.replace('/portal');
      } else {
        await signOut();
        router.replace('/sin-acceso');
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
        setServerError('El correo o la contraseña no son correctos.');
      } else {
        setServerError('No se pudo iniciar sesión. Intentá de nuevo.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <Card className="gap-4">
            <Card.Header>
              <Card.Title>Iniciar sesión</Card.Title>
              <Card.Description>Ingresá con tu correo y contraseña.</Card.Description>
            </Card.Header>
            <Card.Body className="gap-4">
              <SignInForm
                values={values}
                errors={errors}
                serverError={serverError}
                isSubmitting={isSubmitting}
                onChange={onChange}
                onSubmit={onSubmit}
              />
              <Pressable className="flex-row justify-center" onPress={() => router.push('/auth/sign-up')}>
                <Text className="text-sm text-muted">¿No tenés cuenta? </Text>
                <Text className="text-sm font-semibold text-primary-dark">Crear una cuenta</Text>
              </Pressable>
            </Card.Body>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </StyledSafeAreaView>
  );
}
```

- [ ] **Step 3:** Crear la guarda de invitado `app/auth/_layout.tsx`:

```tsx
import { Redirect, Slot } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { esPaciente } from '@/lib/landing';

export default function AuthLayout() {
  const { status, session } = useAuth();

  if (status === 'authenticated' && session && esPaciente(session)) {
    return <Redirect href="/portal" />;
  }

  return <Slot />;
}
```

- [ ] **Step 4:** Verificar. Run: `cd native && npm run typecheck && npm run lint`. Expected: PASS.

### Task 6: Guarda de paciente, portal y pantalla sin acceso

**Files:**

- Create: `native/src/app/(patient)/_layout.tsx`
- Create: `native/src/app/(patient)/portal.tsx`
- Create: `native/src/app/sin-acceso.tsx`

**Interfaces:**

- Consumes: `useAuth`, `esPaciente`, `StyledSafeAreaView`.
- Produces: ruta `/portal` protegida y pantalla pública `/sin-acceso`.

- [ ] **Step 1:** Crear la guarda de paciente `app/(patient)/_layout.tsx`:

```tsx
import { Redirect, Slot } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { esPaciente } from '@/lib/landing';

export default function PatientLayout() {
  const { status, session } = useAuth();

  if (status === 'unauthenticated') {
    return <Redirect href="/auth/sign-in" />;
  }

  if (status === 'authenticated' && session && !esPaciente(session)) {
    return <Redirect href="/sin-acceso" />;
  }

  return <Slot />;
}
```

- [ ] **Step 2:** Crear el portal `app/(patient)/portal.tsx`:

```tsx
import { Button, Card } from 'heroui-native';
import { View } from 'react-native';

import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';
import { useAuth } from '@/context/AuthContext';

export default function PatientPortalScreen() {
  const { session, signOut } = useAuth();
  const nombre = session?.persona.nombre;

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center px-6">
        <Card className="gap-4">
          <Card.Header>
            <Card.Title>Portal del paciente</Card.Title>
            <Card.Description>
              {nombre
                ? `Hola, ${nombre}. Este es tu espacio como paciente.`
                : 'Este es tu espacio como paciente.'}
            </Card.Description>
          </Card.Header>
          <Card.Body>
            <Button variant="secondary" onPress={signOut}>
              <Button.Label>Cerrar sesión</Button.Label>
            </Button>
          </Card.Body>
        </Card>
      </View>
    </StyledSafeAreaView>
  );
}
```

- [ ] **Step 3:** Crear `app/sin-acceso.tsx`:

```tsx
import { Button, Card } from 'heroui-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';

export default function SinAccesoScreen() {
  const router = useRouter();

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center px-6">
        <Card className="gap-4">
          <Card.Header>
            <Card.Title>Sin acceso</Card.Title>
            <Card.Description>Esta app es solo para pacientes.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Button variant="primary" onPress={() => router.replace('/auth/sign-in')}>
              <Button.Label>Volver a iniciar sesión</Button.Label>
            </Button>
          </Card.Body>
        </Card>
      </View>
    </StyledSafeAreaView>
  );
}
```

- [ ] **Step 4:** Verificar. Run: `cd native && npm run typecheck && npm run lint`. Expected: PASS.

### Task 7: Verificación integral y prueba manual

**Files:**

- Modify: `native/README.md` (opcional: notar que sign-in ya es real)

- [ ] **Step 1:** Correr la calidad completa. Run: `cd native && npm run lint && npm run typecheck && npm run format:check`. Expected: PASS. Si `format:check` falla, correr `npm run format` y repetir.
- [ ] **Step 2:** Levantar el `server` local (`docker compose up -d db` + `server: npm run dev`) y arrancar Metro (`native: npm run start`); abrir con Expo Go.
- [ ] **Step 3:** Checklist manual E2E:
  - Paciente válido → `POST /auth/sign-in` 200, `GET /auth/me` 200, redirección a `/portal`, saludo con nombre.
  - Contraseña incorrecta y correo inexistente → ambos muestran "El correo o la contraseña no son correctos.".
  - Cuenta no paciente (staff/admin) → `/sin-acceso`, sin token en memoria.
  - `Cerrar sesión` en `/portal` → vuelve a `/auth/sign-in`; navegar a `/portal` redirige a sign-in.
  - Con sesión de paciente, abrir `/auth/sign-in` → redirige a `/portal`.
  - Simular `401 UNAUTHENTICATED` (token inválido) → cierre de sesión y vuelta a sign-in.
  - Server apagado → mensaje genérico de error.
- [ ] **Step 4:** Dejar los cambios **sin commitear** para revisión manual del usuario.

## Self-Review

- **Cobertura de la spec:** CA01 (Task 5/guarda invitado + home existente), CA02 (Task 2/5), CA03/CA04 (Task 3/5 + error genérico), CA05 (Task 1/4), CA06/CA07 (Task 3), CA08 (Task 2/5), CA09 (Task 6 + `requireAuth` del server), CA10 (Task 4/6), CA11 (Task 4/5), CA12 (Task 4). Sin placeholders.
- **Consistencia de tipos:** `Session`, `SignInRequest`, `SignInResponse`, `esPaciente`, `resolveLanding`, `validateSignIn`, `useMe`, `signIn`, `getMe`, `AuthProvider`, `useAuth` se definen antes de consumirse y con la misma firma en todas las tareas.
- **Review Focus:** rechazo de no pacientes (Task 5/6), inyección de token (Task 1), 401 global (Task 4), protección de `/portal` (Task 6), mensaje genérico (Task 5), sesión en memoria (Task 4) — todos con verificación en Task 7.
