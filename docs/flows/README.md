# Flujos (flows)

Diagramas de flujo de los procesos del sistema, escritos en
[Mermaid](https://mermaid.js.org/) y versionados junto al código.

## Convenciones

- **Idioma:** español.
- **Formato:** Mermaid embebido en Markdown. Sin imágenes externas (los
  diagramas se renderizan desde el texto).
- **Nombres:** `NNN-<tema>.md`, usando el mismo número que la spec
  relacionada cuando exista (p. ej. `001-sign-up.md`).
- **Diagramas:** se usan `sequenceDiagram` de Mermaid para documentar la
  interacción entre actores (persona, cliente, API, base de datos) y el orden de
  los pasos. Para máquinas de estado puras puede usarse `stateDiagram-v2`.
- **Contenido mínimo de cada flujo:**
  - Actores y precondiciones.
  - Pasos del proceso.
  - Decisiones y validaciones.
  - **Errores** posibles y cómo se informan.
  - **Efectos en datos:** qué entidades y columnas se crean, modifican o dan de
    baja.
- **Referencias:** enlazar a la spec (`docs/specs/`) y al modelo
  (`docs/models/`) correspondientes.

## Índice

| Flujo                                      | Descripción                                                        |
| ------------------------------------------ | ------------------------------------------------------------------ |
| [`001-sign-up.md`](./001-sign-up.md)       | Alta de usuario (onboarding, API y persistencia).                  |
| [`002-roles-base.md`](./002-roles-base.md) | Seed de roles, backfill y asignación de `PACIENTE` en el registro. |
| [`003-sign-in.md`](./003-sign-in.md)       | Inicio de sesión, sesión JWT, guards de ruta y cierre de sesión.   |
