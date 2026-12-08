# GTIN por fármaco y captura GS1 DataMatrix de lotes

> **For agentic workers:** pasos con checkbox. Ejecutar en orden; detenerse ante
> cualquier falla y reportarla. No hacer `git add` ni `git commit` salvo pedido
> explícito. **Cada etapa se cierra y se reporta antes de empezar la siguiente.**

**Goal:** incorporar un GTIN único por fármaco y extender la lectura de imágenes
de lotes para interpretar campos GS1 DataMatrix, dejando para carga manual todo
dato ilegible, ausente o ambiguo.

**Estado:** implementado y verificado. La base de datos local de desarrollo quedó
alineada con el seed (34 fármacos / 14 lotes).

**Alcance:** `server`, `client`, seeds, migraciones, tests, esta guía y
`docs/guias/guia-sistema-y-demo.md`.

---

## Contexto

El alta de lote por foto ya existía, pero solo devolvía texto leído y obligaba a
elegir el fármaco a mano. Los envases reales usan un DataMatrix con varios
identificadores de aplicación. Se quiere aprovechar el GTIN para resolver el
fármaco contra el catálogo sin que la IA invente un `id`.

La demo usa valores **inventados**: no son GTIN de productos reales ni se valida
el dígito verificador. Sirven para mostrar el circuito completo de lectura,
resolución y alta.

---

## Decisiones cerradas

1. **GTIN = texto de 14 dígitos.** `varchar(14)`, `NOT NULL`, `UNIQUE` e check
   `^[0-9]{14}$`. Se guarda como texto para conservar ceros a la izquierda. No
   se calcula ni valida el dígito verificador (opción elegida para la demo).
2. **Valores del seed:** `77900000000001` … `77900000000034`, asignados en el
   orden canónico de `FARMACOS_SEED`. Se sincronizan por `nombreComercial` en
   cada corrida de `db:seed`, para reemplazar los valores provisionales del
   backfill.
3. **Nuevos fármacos:** Enalapril 10 mg, Amlodipino 5 mg y Levotiroxina 100 mcg,
   con sus principios activos y un lote cada uno. El lote de Levotiroxina no
   tiene fecha de fabricación: cubre el caso de remito sin ese dato.
4. **GS1 DataMatrix:** `(02)` → `gtin`, `(17)` → `fechaVencimiento`, `(10)` →
   `codigoLote`, `(37)` → `cantidad`. `(90)` se ignora: no se guarda ni se usa
   para elegir fármaco. `(17)` viene en `AAMMDD`; `AA 00-49` es 2000–2049 y
   `AA 50-99` es 1950–1999.
5. **Null antes que inventar.** Un campo ilegible, ambiguo o ausente vuelve
   `null`. El formulario conserva el valor anterior y el usuario lo completa a
   mano. La IA nunca devuelve un `idFarmaco`.
6. **Fabricación opcional.** La columna ya era nullable. `fechaFabricacion` es
   opcional en los contratos y en el formulario; si viene, no puede ser futura
   ni posterior al vencimiento. El alta con `null` es válida.
7. **La IA no escribe.** `POST /ia/lotes/imagen` solo devuelve `{ campos }` con
   los seis campos normalizados. El alta la hace el formulario con
   `POST /lotes`.
8. **Autoselección por GTIN en el cliente.** Al aplicar la propuesta se dispara
   una búsqueda por el GTIN; el cliente selecciona el fármaco solo si coincide
   con el catálogo. Si no coincide o no se leyó, el usuario lo elige.

---

## Etapa 1 — Base de datos y contrato de fármaco

- [x] `db/schema/farmaco.ts`: columna `gtin`, índice único
      `farmaco_gtin_uidx` y check `farmaco_gtin_formato_check`.
- [x] Migración `0017_shallow_zuras.sql`: agrega la columna nullable, hace
      backfill provisional con `77990000000000 + row_number()`, endurece a
      `NOT NULL` y crea índice/check. El backfill evita fallar en bases ya
      sembradas; `db:seed` después lo reemplaza por los GTIN canónicos.
- [x] Ajuste necesario en `0016_nice_archangel.sql`: el backfill de
      `codigo_lote` usa el UUID completo sin guiones, no solo los primeros 12
      caracteres. Los IDs fijos del seed comparten prefijo y el índice único
      `(id_hospital, codigo_lote)` rechazaba los códigos acortados.
- [x] `farmaco.schemas.ts`: `gtin` obligatorio con regex de 14 dígitos; la
      búsqueda por texto incluye `gtin` y el mensaje de error lo menciona.
- [x] `farmaco.repository.ts`: `FarmacoListado`/`FarmacoDetalle` exponen `gtin`
      y `buscarPorTexto` filtra por `ilike(farmaco.gtin, ...)`.
- [x] `farmaco.service.ts`: traduce la violación del índice a
      `400 GTIN_DUPLICADO` con `details: [{ field: 'gtin' }]`.
- [x] Tests: GTIN inválido/duplicado y búsqueda por GTIN.

## Etapa 2 — Lotes sin fecha de fabricación

- [x] `lote.schemas.ts`: `fechaFabricacion` es `nullish()` en alta y edición;
      `validarFechasLote` solo valida si hay valor.
- [x] `lote.service.ts`: helper `aFechaFabricacion` colapsa `''`/`null` en
      `null`; ninguna ruta exige la fecha.
- [x] `lote.repository.ts`: acepta y devuelve `fechaFabricacion: Date | null`.
- [x] Tests: alta de lote sin fabricación y validación cuando la fecha sí está.

## Etapa 3 — Lectura GS1 en el Hub de IA

- [x] `imagen-lote.schemas.ts`: el esquema del modelo incorpora `gtin` y el
      contrato de salida documenta cada identificador GS1.
- [x] `imagen-lote.service.ts`: prompt con `(02)`, `(17)`, `(10)`, `(37)` y la
      instrucción explícita de ignorar `(90)`; normalización de GTIN agrupado
      con espacios/guiones; conversión de `AAMMDD` a `AAAA-MM-DD`; fechas
      imposibles o futuras de fabricación se descartan a `null`.
- [x] `formularios.ts`: el formulario `farmaco` incluye `gtin` como campo
      requerido; el de `lote` mantiene fabricación opcional.
- [x] Tests: GTIN con espacios, fecha `(17)`, campos ambiguos en `null` y
      descripción del prompt GS1.

## Etapa 4 — Seed y base local

- [x] `seeds/farmacia.ts`: GTIN canónicos para los 31 fármacos existentes y los
      3 nuevos; nuevos principios activos; 3 lotes seed adicionales.
- [x] `db/seed.ts`: sincroniza `gtin` por `nombreComercial` con un update
      acotado, después de insertar/referencear fármacos.
- [x] Tests de seed: GTIN únicos y de 14 dígitos, fármacos nuevos referenciados
      y lote sin fabricación.
- [x] Alineación de la BD local: backup `pg_dump`, borrado de datos de smoke,
      migración `0016`/`0017`, seed y restauración de los códigos de lote
      canónicos. Verificado: 34 fármacos con 34 GTIN distintos y 14 lotes con
      14 códigos distintos.

## Etapa 5 — Cliente

- [x] `types/`: `farmaco.gtin` en listado/detalle/request de alta; GTIN en
      `CamposLoteExtraidos`; `fechaFabricacion` opcional en alta/edición de
      lote.
- [x] `FarmacoFormModal`: campo GTIN requerido, validación de 14 dígitos,
      registro en el asistente y visualización del error
      `GTIN_DUPLICADO`.
- [x] `FarmacosTable` y `FarmacoFichaModal`: muestran el GTIN.
- [x] `etiquetaFarmaco`: incluye el GTIN en selects y pickers.
- [x] Búsquedas: placeholder de catálogo y de lote mencionan el GTIN.
- [x] `LoteFormModal`: preview de los seis campos leídos (con `null` visible),
      botón "Usar campos" explícito, fabricación opcional, y autoselección por
      GTIN cuando coincide con la lista que trae la página. La modal se
      remonta solo al abrirse para no perder la propuesta al cambiar la
      búsqueda.
- [x] `Farmacia.tsx`: la búsqueda por GTIN descarta la precarga de fármaco para
      que el picker quede visible y pueda autoseleccionarse.
- [x] Fixtures y stories: GTIN en los mocks y story de campos IA parciales.

## Etapa 6 — Documentación y verificación

- [x] Este plan con decisiones, mapeo GS1 y estado de cada etapa.
- [x] `docs/guias/guia-sistema-y-demo.md`: datos del seed, imagen de prueba,
      guion de la demo y notas sobre GTIN inventado.
- [x] `server`: `npm run typecheck`, `npm test`, `npm run lint`, `npm run
format`.
- [x] `client`: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run
format`.
- [x] Storybook revisado para el formulario de lote con campos IA completos e
      incompletos.

---

## Verificación rápida

```bash
# servidor
cd server
npm run typecheck
npm test
npm run lint

# cliente
cd ../client
npm run typecheck
npm run lint
npm run build
```

En la base local:

```sql
SELECT count(*) total, count(DISTINCT gtin) gtines
FROM farmaco;                         -- 34 / 34
SELECT count(*) total, count(DISTINCT codigo_lote) codigos
FROM lote;                            -- 14 / 14
SELECT codigo_lote, fecha_fabricacion
FROM lote
WHERE id = '10000000-0000-4000-8000-000000000014';  -- LEVO-2026-001 / NULL
```

En la UI: buscar `77900000000002` en el catálogo debe traer Ibuprofeno
400 mg; al aplicar una lectura con ese GTIN desde el alta de lote, el fármaco se
selecciona solo y los campos marcados como "No identificado" quedan para
completar a mano.
