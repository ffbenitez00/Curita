# Plan 018 — Estudios del paciente, condiciones y auditoría

**Estado:** implementado. Verificado con typecheck, lint, tests y build.

## Objetivo

Permitir que un `PACIENTE` suba uno o más archivos asociados a una condición,
que el estudio quede disponible globalmente para cualquier hospital que atienda
al paciente y que un usuario con rol habilitado lo audite. Además:

- habilitar el ABM de condiciones para `HOSPITAL_ADMIN`;
- registrar quién y desde qué hospital se modificó por última vez una condición;
- implementar la bitácora general de auditoría en `/dashboard/auditoria`.

## Decisiones

- El estudio pertenece al paciente, no a un hospital. El paciente lo sube con
  `id_hospital = NULL` y cualquier usuario con `estudios.ver` puede consultarlo;
  cualquier usuario con `estudios.verificar` puede revisarlo.
- Revisan `MEDICO`, `HOSPITAL_ADMIN` y `SUPER_ADMIN`.
- El paciente elige condiciones del catálogo global de condiciones activas.
- El paciente solo puede editar o eliminar un estudio mientras está `pendiente`.
  Un estudio rechazado se reintenta con una carga nueva.
- Se permiten hasta 10 archivos activos por estudio y 50 MB acumulados por
  estudio. Cada archivo puede pesar hasta 20 MB.
- Tipos permitidos: PDF, JPG/JPEG y PNG.
- `HOSPITAL_ADMIN` puede gestionar el catálogo global de condiciones. Los
  cambios impactan a todos los hospitales, pero la condición guarda el usuario y
  hospital de la última modificación.
- Solo web; Android queda fuera del alcance.

## Modelo de datos

### `estudio`

- `fecha_estudio date` opcional.
- `observaciones text` opcional.
- Se conserva `adjunto_url` por compatibilidad. Los archivos nuevos viven en
  `estudio_adjunto`.

### `estudio_adjunto`

- `id uuid`.
- `id_estudio uuid` → `estudio.id` (`ON DELETE CASCADE`).
- `clave varchar(255) unique`: nombre interno aleatorio.
- `nombre_original varchar(255)`.
- `mime varchar(100)`.
- `tamano integer`.
- `fecha_alta`, `fecha_baja`.
- Índice por estudio y adjuntos activos.

### `estado_estudio`

- `observacion text`: comentario o motivo de rechazo.

### `condicion`

- `id_usuario_ultima_modificacion uuid` → `usuario.id`
  (`ON DELETE SET NULL`).
- `id_hospital_ultima_modificacion uuid` → `hospital.id`
  (`ON DELETE SET NULL`).
- Se reutiliza `fecha_actualizacion`.

### `auditoria`

Bitácora append-only:

- `id`, `fecha_alta`.
- `id_usuario`, `id_hospital`, `rol`.
- `modulo`, `accion`, `entidad`, `id_entidad`.
- `descripcion`, `datos jsonb`, `ip`, `user_agent`.
- Índices por fecha, módulo, usuario y entidad.

## Archivos

- Directorio privado `ESTUDIOS_DIR` (`./uploads/estudios` por defecto; volumen
  `estudios_data:/data/estudios` en Docker).
- Carga con almacenamiento temporal en disco, validación por firma real y
  movimiento al directorio final con nombre aleatorio.
- Descarga autenticada:
  `GET /estudios/:id/adjuntos/:idAdjunto`, con `estudios.ver` y alcance de
  paciente. Nunca se expone como archivo estático.
- Al reemplazar o quitar un archivo se borra el anterior después de confirmar
  la operación de base.
- Si falla la operación, se limpian los archivos nuevos.

## Endpoints

| Método | Ruta | Permiso |
| --- | --- | --- |
| `GET` | `/estudios` | `estudios.ver` |
| `GET` | `/estudios/condiciones` | `estudios.ver` |
| `GET` | `/estudios/:id` | `estudios.ver` |
| `POST` | `/estudios` | `estudios.subir` |
| `PATCH` | `/estudios/:id` | `estudios.subir` |
| `DELETE` | `/estudios/:id` | `estudios.subir` |
| `GET` | `/estudios/:id/adjuntos/:idAdjunto` | `estudios.ver` |
| `POST` | `/estudios/:id/estados` | `estudios.verificar` |
| `GET` | `/auditoria` | `auditoria.ver` |
| `GET` | `/auditoria/:id` | `auditoria.ver` |

## Permisos

- `MEDICO`: `estudios.verificar`.
- `HOSPITAL_ADMIN`: `condiciones.ver` y `condiciones.gestionar`.
- `PACIENTE`: sin cambios.
- `AUDITOR`: solo lectura.

## Experiencia del paciente

Nueva ruta `/dashboard/mis-estudios`:

- listado paginado con fecha, estudio, estado y cantidad de adjuntos;
- alta con descripción, fecha del estudio, condiciones, observaciones y archivos;
- edición y baja solo en estado `pendiente`;
- detalle con condiciones, archivos, historial, motivo de rechazo y descarga;
- reintento de carga para estudios rechazados.

## Bandeja de revisión

`/dashboard/estudios` se habilita para `MEDICO`:

- filtros por estado, búsqueda por paciente/DNI y condición;
- detalle con datos del paciente, condiciones solicitadas, condiciones
  confirmadas, adjuntos e historial;
- observación al iniciar revisión, aprobar o rechazar;
- rechazo con motivo obligatorio.

## Bitácora general

- Reemplaza el placeholder de `/dashboard/auditoria`.
- Registra mutaciones exitosas y descargas de adjuntos.
- Redacta contraseñas, tokens y contenido binario.
- `SUPER_ADMIN` y `AUDITOR` global ven todo; `HOSPITAL_ADMIN` ve los eventos de
  su hospital activo.
- Tabla con filtros, ordenamiento server-side, paginación y detalle.
- Sin endpoints de edición ni borrado.

## Pruebas

- Alcance del paciente en listar, ver, crear, editar, eliminar y descargar.
- Límites de archivos: cantidad, tamaño individual, total, tipos y firmas.
- Eliminación y reemplazo de adjuntos.
- Bloqueo de edición/baja fuera de `pendiente`.
- Condiciones activas y obligatoriedad.
- Transiciones de estado y observación obligatoria al rechazar.
- Última modificación de condición con usuario y hospital.
- Bitácora: registro, redacción, filtros, alcance y ausencia de mutaciones.
- Typecheck, lint, build y prueba manual del circuito completo.
