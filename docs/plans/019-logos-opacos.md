# Logos institucionales con carpeta opaca

**Goal:** dejar de exponer el `id` del hospital en la URL pública del logo. Cada
hospital guarda su PNG en una carpeta aleatoria (`<token>/hospital-logo.png`) y la
API devuelve una URL opaca. Los logos existentes se migran automáticamente, sin
pedir una nueva subida.

**Estado:** implementado.

## Contexto

El plan 011 guardaba el logo como `UPLOADS_DIR/{idHospital}.png` y lo publicaba en
`/logos/{idHospital}.png`. Eso filtraba la PK del hospital en el HTML y permitía
enumerar logos. La solución no cambia el flujo de subida/borrado del cliente, solo
el nombre y la ubicación del archivo.

## Modelo de datos

| Elemento    | Decisión                                                               |
| ----------- | ---------------------------------------------------------------------- |
| Columna     | `hospital.logo_token varchar(64) UNIQUE NULL`                          |
| Token       | 16 bytes aleatorios en hexadecimal (32 caracteres); no deriva del `id` |
| Archivo     | `UPLOADS_DIR/<token>/hospital-logo.png`                                |
| URL pública | `/logos/<token>/hospital-logo.png`                                     |
| Sin logo    | `logoUrl: null` (el cliente decide el fallback)                        |
| Reemplazo   | conserva el token: la URL no cambia                                    |
| Borrado     | limpia el token y elimina la carpeta completa                          |

La migración `0015_flat_vin_gonzales.sql` agrega la columna y su constraint
`hospital_logo_token_unique`. Es nullable para no romper hospitales sin logo.

## Backfill de logos existentes

`server/src/db/migrar-logos.ts` recorre todos los hospitales con `logo_token`
nulo, busca el archivo legacy `UPLOADS_DIR/{id}.png`, lo mueve a
`<token>/hospital-logo.png` y persiste el token. Si el archivo no existe, no hace
nada. Es idempotente: una segunda corrida devuelve `0 migrados`.

```bash
# Desarrollo local
cd server
npm run db:migrate
npm run db:migrar-logos

# Docker (el script compilado vive en dist/)
docker compose exec server node dist/db/migrar-logos.js
```

En el entorno de desarrollo se migraron los cinco hospitales activos del volumen
`curita_logos_data` y se verificó que los cinco logos responden `200 image/png`.

## Server

- `hospital.logo.ts`: genera tokens, valida que el token sea un único segmento
  (defensa contra path traversal), resuelve rutas y arma `urlLogo` /
  `logoUrlSql`.
- `hospital.repository.ts`: `obtenerLogoToken` / `actualizarLogoToken`; el
  listado y la sesión devuelven `logoUrl` opcional.
- `hospital.service.ts`: en la primera subida crea el token y lo persiste; en las
  siguientes reutiliza la carpeta. Escribe un archivo temporal y hace `rename`
  atómico. Al eliminar, limpia el token antes de borrar la carpeta.
- `auth.service.ts`: `SessionHospital` incluye `logoUrl`.
- `turno.repository.ts`: `hospitalLogoUrl` en listado y detalle de turno.
- `lote.repository.ts`: `hospital.logoUrl` en el detalle de receta.
- `app.ts`: sigue sirviendo `UPLOADS_DIR` en `/logos` con `express.static`; no
  hay endpoint adicional ni lectura autenticada (el logo es institucional).

## Client

- `HospitalLogo` recibe `logoUrl` (ya no `idHospital`). Si el `img` falla,
  muestra iniciales u oculta el bloque; al cambiar la URL se recupera solo.
- `lib/logo.ts` convierte `/logos/...` en `/api/logos/...` para que el reverse
  proxy (Vite dev / nginx) lo enrute al server.
- `Vista.hospitalLogoUrl` se arma desde la sesión; `VistaContext` refresca el
  objeto de la vista activa cuando cambia la sesión.
- Las mutaciones de subir/quitar logo invalidan `hospitales` y `auth/me` para
  actualizar tabla, header y selector de contexto.
- Turnos (`hospitalLogoUrl`) y recetas (`hospital.logoUrl`) consumen la URL
  opaca en el comprobante y en la receta imprimible.

## Verificación

- `server`: `npm run typecheck`, `npm run lint`, `npm test`.
- `client`: `npm run typecheck`, `npm run lint`, `npm run build`,
  `npm run build-storybook`.
- `GET /logos/<token>/hospital-logo.png` → `200 image/png`.
- Ninguna URL de logo contiene el `id` del hospital.
- `npm run db:migrar-logos` dos veces: la segunda no migra nada.
- El contenedor `server` arranca healthy después del cambio.

## Relacionado

- Reemplaza el Bloque 3 del `docs/plans/011-gestion-hospitales.md` (logo
  `{id}.png`).
- El token es solo un identificador de carpeta: no es un secreto ni un mecanismo
  de autorización. La protección real sigue siendo que el archivo es un activo
  público sin datos de pacientes.
