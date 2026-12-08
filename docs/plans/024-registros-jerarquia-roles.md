# Registros DNI-primero y jerarquía de roles

> **For agentic workers:** pasos con checkbox. Ejecutar en orden; detenerse ante
> cualquier falla y reportarla. No hacer `git add` ni `git commit` salvo pedido
> explícito.

**Goal:** unificar todos los altas alrededor del **DNI como primer dato** y
formalizar la **jerarquía de roles** para otorgar/revocar autorizaciones sin
romper el alcance hospitalario existente.

**Architecture:** el backend sigue siendo la autoridad. La jerarquía se declara
en un módulo puro (`rol.jerarquia.ts`) que consumen `usuario`, `auth`,
`paciente` y `profesional`. Los endpoints de alta exponen un chequeo
`disponibilidad` por DNI y un alta que decide entre crear persona, vincular una
persona sin cuenta, agregar un rol a una cuenta existente o avisar que ya está
registrado. El frontend solo guía el flujo; nunca concede permisos.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest +
supertest, React 19, TanStack Query v5.

---

## 1. Jerarquía de roles

```
SUPER_ADMIN (0)
└── HOSPITAL_ADMIN (1)
    ├── MEDICO (2)
    ├── ENFERMERO (2)
    ├── FARMACEUTA (2)
    ├── RECEPCIONISTA (2)
    ├── AUDITOR (2)
    └── PACIENTE (2)
```

Reglas de otorgamiento:

1. El actor solo puede otorgar roles de **nivel mayor o igual** al suyo
   (`nivelRol(rol) >= nivelActor`).
2. `SUPER_ADMIN` global puede otorgar cualquier rol, incluido `SUPER_ADMIN`.
3. `HOSPITAL_ADMIN` puede otorgar `HOSPITAL_ADMIN` **solo en su hospital** y
   cualquier rol hoja.
4. Los roles no globales exigen hospital. El hospital nunca se toma del cliente
   para actores no globales: se fuerza el hospital activo.
5. `PACIENTE` sigue siendo global (`id_hospital = NULL`). Lo otorgan el sign-up,
   el alta administrativa de pacientes y quien tenga `pacientes.gestionar`.
6. Un rol profesional (`MEDICO`, `ENFERMERO`, `FARMACEUTA`) exige matrícula y
   crea el subtipo en `profesional`/`medico|enfermero|farmaceuta` en la misma
   transacción.

Reglas de revocación:

1. No se puede revocar la **última** asignación activa (se mantiene).
2. No se puede revocar una asignación de **mayor jerarquía** que la propia.
3. Si el objetivo tiene un rol activo de **mayor jerarquía** que el rol a
   revocar, no se puede revocar (protege al superior).
4. Para revocar un rol de **misma jerarquía**, el actor debe tener una
   asignación activa del **mismo rol y mismo ámbito** con `fecha_alta` anterior
   a la del objetivo.
5. Nadie puede quitarse a sí mismo su rol de **mayor jerarquía** (ej.
   `SUPER_ADMIN` puede quitarse `HOSPITAL_ADMIN`, no `SUPER_ADMIN`).
6. El alcance hospitalario se sigue validando contra las asignaciones reales.

Códigos nuevos: `ROL_JERARQUIA_INSUFICIENTE`, `AUTO_ROL_MAYOR`,
`OBJETIVO_CON_ROL_SUPERIOR`, `ANTIGUEDAD_INSUFICIENTE`, `MATRICULA_REQUERIDA`.

---

## 2. Contratos por flujo

### 2.1 Sign-up público (`/auth/sign-up`)

- `GET /auth/disponibilidad?numeroDocumento=&fechaNacimiento=`:
  - sin persona → `estadoDocumento: 'disponible'`.
  - persona sin cuenta → `'registrable'` + prefill (si la fecha coincide).
  - persona con cuenta → `'registrado'` + `tieneRolPaciente`.
- Si la cuenta existe y **no** tiene `PACIENTE`, el sign-up no crea nada:
  muestra “Ya tenés cuenta” y, si hay sesión iniciada con ese DNI, ofrece
  **Agregar rol Paciente**.
- `POST /auth/paciente` (autenticado): body `{ numeroDocumento }`. Valida que
  el DNI sea el de la sesión, agrega `PACIENTE` y asegura la ficha. 409 si ya
  lo tiene.
- El alta existente (persona sin cuenta) se mantiene: precarga editable y crea
  persona + usuario + `PACIENTE` + ficha.

### 2.2 Pacientes (`/dashboard/pacientes`)

- `GET /pacientes/disponibilidad?numeroDocumento=` (`pacientes.ver`):
  `disponible | persona_sin_cuenta | con_cuenta_sin_rol | ya_paciente` + datos
  de persona.
- `POST /pacientes` (`pacientes.gestionar`):
  - sin `idPersona`: crea persona + ficha (sin cuenta), como hoy.
  - con `idPersona`: vincula la ficha a una persona existente y, si tiene
    cuenta sin `PACIENTE`, agrega el rol global en la misma transacción.
- `RECEPCIONISTA` recibe `pacientes.gestionar` en el seed.

### 2.3 Profesionales (`/dashboard/profesionales`)

- El listado y el alta se acotan al hospital activo (o al elegido por un
  `SUPER_ADMIN` global mediante el chip de hospitales de Farmacia).
- `GET /profesionales/disponibilidad?numeroDocumento=` (`profesionales.ver`):
  persona, cuenta, subtipos ya registrados.
- `POST /profesionales` (`profesionales.gestionar`):
  - persona inexistente → crea persona + cuenta + profesional + subtipo + rol
    en el hospital.
  - persona sin cuenta → crea cuenta + subtipo + rol.
  - persona con cuenta → agrega subtipo (si falta) + rol en el hospital.
  - subtipo y rol ya presentes → 409 idempotente informativo.
- Matrícula obligatoria. Especialidades solo para `medico`.

### 2.4 Usuarios (`/dashboard/usuarios`)

- `GET /usuarios/disponibilidad?numeroDocumento=` (`usuarios.ver`):
  `disponible | persona_sin_usuario | usuario_activo | usuario_inactivo`.
- `POST /usuarios` acepta `roles: [{ rol, idHospital?, numeroMatricula?,
  idEspecialidades? }]` (múltiples roles) además del `rolInicial` histórico.
- Cada rol se valida con la jerarquía y el alcance. Los roles profesionales
  crean el subtipo correspondiente.
- `SUPER_ADMIN` puede crear sin rol; `HOSPITAL_ADMIN` debe indicar al menos uno.
- La ficha permite agregar roles profesionales con matrícula.

---

## 3. Backend — tareas

- [x] `server/src/modules/rol/rol.jerarquia.ts`: niveles, helpers puros y
      `resolverAlcanceAsignacion`.
- [x] `usuarioRol.repository.ts`: `buscarAsignacionActivaPorRol`.
- [x] `usuario.schemas.ts`: `roles[]`, datos profesionales, disponibilidad.
- [x] `usuario.service.ts`: jerarquía, multi-rol, subtipos, revocación con
      antigüedad, `disponibilidad`.
- [x] `usuario.routes.ts` / `controller.ts`: `GET /usuarios/disponibilidad`.
- [x] `auth.schemas.ts` / `service.ts` / `routes.ts`: `POST /auth/paciente`,
      `tieneRolPaciente`, `numeroDocumento` en sesión.
- [x] `paciente.schemas.ts` / `service.ts` / `repository.ts` / `routes.ts`:
      disponibilidad y alta por `idPersona` con rol global.
- [x] `profesional.schemas.ts` / `repository.ts` / `service.ts` /
      `dependencies.ts` / `routes.ts` / `controller.ts`: disponibilidad, alta
      completa y listado por hospital.
- [x] `db/seeds/permisos.ts`: `RECEPCIONISTA` + `pacientes.gestionar`.
- [x] Tests: jerarquía de otorgamiento/revocación, antigüedad, alta por DNI,
      disponibilidad.

## 4. Frontend — tareas

- [x] Tipos/servicios/hooks: jerarquía, disponibilidad, multi-rol, alta
      profesional, agregar rol paciente.
- [x] `SignUpContext` + `SignUp`: cuenta existente sin `PACIENTE` y confirmación
      autenticada.
- [x] `PacienteFormModal` + `Pacientes`: paso DNI y vinculación.
- [x] `Profesionales`: chip de hospital, alta y aviso de disponibilidad.
- [x] `UsuarioFormModal` + `UsuarioRolesModal`: DNI-primero, multi-rol, datos
      profesionales y opciones según jerarquía.

## 5. Validación

- [x] `server`: `npm run typecheck`, `npm test`.
- [x] `client`: `npm run typecheck`, `npm run lint`.
- [ ] Smoke manual: sign-up nuevo, sign-up sobre persona sin cuenta, agregar
      `PACIENTE` a cuenta existente, alta de paciente sin cuenta, alta de
      profesional nuevo/existente, multi-rol en Usuarios, revocación con
      antigüedad.

Estado de la validación automática: `server` pasa `typecheck`, `lint` y los 1120
tests (56 archivos); `client` pasa `typecheck` y `lint` sin errores (quedan 10
warnings preexistentes de `storybook/no-redundant-story-name` en stories).

Smoke read-only sobre el stack levantado: `/auth/me` expone
`persona.numeroDocumento`; `/usuarios/disponibilidad` devuelve `disponible` para
un DNI libre y `usuario_activo` para uno con cuenta;
`/profesionales/disponibilidad` distingue `disponible` de `ya_profesional` con
sus subtipos; `/pacientes/disponibilidad` distingue `ya_paciente` de
`con_cuenta_sin_rol`. Queda pendiente el recorrido manual de altas/mutaciones y
revocación en la UI.
