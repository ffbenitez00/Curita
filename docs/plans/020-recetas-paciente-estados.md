# Recetas del paciente y cambios de estado

**Goal:** que un `PACIENTE` vea en el dashboard todas las recetas que le
emitieron, en cualquier hospital, y que tanto su portal como la vista de recetas
del staff muestren cuándo cambió el estado y quién lo hizo.

**Estado:** implementado.

## Alcance

- Portal del paciente: nueva pantalla `/dashboard/mis-recetas` y endpoint
  `GET /recetas/mias`.
- Vista de staff `/dashboard/recetas`: conserva el ámbito por hospital y suma el
  último cambio de estado en la tabla.
- Detalle imprimible `/dashboard/recetas/:id`: muestra el historial completo de
  estados en pantalla, fuera de la hoja de impresión.
- Sin migración: el historial ya vive en `estado_receta` y el autor en
  `id_usuario`.

## Server

| Cambio              | Detalle                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /recetas/mias` | Exige `recetas.ver`; no pide `hospitalId`. El paciente sale de `actor.idPersona`.                          |
| `listarMisRecetas`  | Lista recetas de todos los hospitales, filtrando por `idPaciente` del actor.                               |
| `GET /recetas`      | Sin cambios de contrato: sigue exigiendo `hospitalId` y `recetas.ver`.                                     |
| Listado             | Agrega `hospitalNombre` y `ultimoCambioEstado` (`numero`, `estado`, autor y fecha).                        |
| Detalle             | Agrega `historial` con todos los estados activos, en orden cronológico.                                    |
| Repositorio         | El filtro `idHospital` pasa a ser opcional; el historial resuelve nombre y apellido del usuario con joins. |

El estado inicial de una receta se sigue registrando sin autor, porque nace junto
con la receta en la misma transacción. Las transiciones posteriores (vencida,
consumida) guardan el usuario que las ejecutó.

## Client

- `MisRecetas` usa `useMisRecetas` y `RecetasTable` en modo `paciente`: oculta
  las columnas del propio paciente y muestra el hospital debajo del fármaco.
- La columna **Estado** de ambas tablas muestra el chip y, debajo, la fecha del
  último cambio con el responsable (`Sistema` si no hubo usuario).
- `RecetaImprimible` agrega una tarjeta **Historial de estados** con
  `print:hidden` para no alterar la receta impresa.
- La navegación incorpora **Mis recetas** solo para `PACIENTE`.
- Se actualizaron fixtures y stories; `RecetasTable` tiene la variante
  `PortalPaciente`.

## Verificación

- `server`: `npm run typecheck`, `npm run lint`, `npm test`.
- `client`: `npm run typecheck`, `npm run lint`, `npm run build`,
  `npm run build-storybook`.

## Relacionado

- `docs/plans/018-estudios-paciente-condiciones-auditoria.md`: mismo criterio de
  portal global del paciente e historial de estados mostrado como en estudios.
- `docs/plans/013-farmacia-dispensacion.md`: origen de las recetas y de sus
  transiciones `disponible → consumida | vencida`.
