# Hub de IA: infraestructura, asistente, redacción, imágenes y resumen

> **For agentic workers:** pasos con checkbox. Ejecutar en orden; detenerse ante
> cualquier falla y reportarla. No hacer `git add` ni `git commit` salvo pedido
> explícito. **Cada etapa se cierra y se reporta antes de empezar la siguiente.**

**Goal:** incorporar un ecosistema de IA a Curita con un **Hub centralizado** en
el servidor y cuatro features independientes: asistente global con RAG sobre
documentación, asistente de redacción de observaciones, procesamiento de
imágenes para carga de lotes y resumen clínico en la atención.

**Estado:** todas las etapas (2, 3, 3B, 3C, 3D, 3E, 4, 5, 5B, 6, 7 y 8)
implementadas.

**Proveedor:** Groq (`groq-sdk`), solo backend. `GROQ_API_KEY` y los modelos
viven únicamente en el entorno del servidor (local y `docker-compose`).

---

## Decisiones cerradas

1. **Permisos de dominio, sin `ia.*`.** Cada feature reutiliza el permiso que ya
   existe: `historial.ver` (resumen), `turnos.atender` (redacción),
   `lotes.recibir` + `requireAdmin` (imágenes). El asistente global no exige
   permiso propio: responde según `res.locals.permisos`.
2. **Preferencias en `localStorage`** (`curita.ia.*`), independientes de RBAC.
   Todas las features arrancan activas (`true`) cuando no hay valor guardado y
   se pueden ocultar desde Configuración. Además, redacción e imágenes de lotes
   exigen un **rol asignado** (`MEDICO` / `FARMACEUTA`) que el servidor resuelve
   desde `usuario_rol`, no desde el rol activo ni desde el cliente. `PACIENTE`
   no ve ninguna de las dos opciones. Los permisos de dominio se validan
   igualmente en cada endpoint.
3. **Base de conocimiento dentro del servidor**
   (`server/src/modules/ia/conocimiento/*.md`) y copia en el build de Docker.
   No se lee `docs/` en runtime.
4. **Catálogo de rutas como fuente de verdad en el servidor.** El cliente lo
   consume; no se duplica la lista.
5. **Modelos:** `openai/gpt-oss-120b` (texto y resumen), `openai/gpt-oss-20b`
   (redacción), `qwen/qwen3.8-27b` (imágenes). Capa de proveedor desacoplada y
   degradación a carga manual si el modelo visual no está disponible.
6. **Sin escrituras a base de datos por parte de la IA.** Todo lo que produce es
   una propuesta que el usuario revisa y confirma por el flujo existente.

### Capacidades verificadas del proveedor

| Capacidad                   | Modelo                                      | Notas                                                      |
| --------------------------- | ------------------------------------------- | ---------------------------------------------------------- |
| Texto                       | `openai/gpt-oss-120b`, `openai/gpt-oss-20b` | —                                                          |
| Imagen / OCR                | `qwen/qwen3.8-27b`                          | máx. 3 imágenes, 2048 tokens/imagen, 20 MB                 |
| Structured Outputs `strict` | los tres                                    | todos los campos `required`, `additionalProperties: false` |
| Streaming + structured      | **no soportado**                            | el Hub nunca hace streaming                                |

Límites del **Free Plan** (organización, no usuario): 30 RPM, 1.000 RPD,
8.000 TPM, 200.000 TPD por modelo. Implicancia: ~3 imágenes/minuto y ~97
imágenes/día. Alcanza para desarrollo y demo; para operación real hace falta
Developer plan o cambiar de proveedor (solo configuración).

---

## Etapa 2 — Hardening crítico e infraestructura del Hub

### Hardening (riesgos R1, R2, R3, R10)

- [x] `middleware/auditoria.ts`: alta de `ia` en `ENTIDADES` como red de
      seguridad; el descriptor real lo escribe el controller.
- [x] `auditoria.service.ts`: `CLAVE_SENSIBLE` cubre texto clínico y de IA
      (`observacion`, `diagnostico`, `prompt`, `respuesta`, `historial`,
      `transcripcion`, `imagen`).
- [x] `app.ts`: `express.json({ limit: '100kb' })` explícito + límite de
      caracteres de entrada en el Hub.
- [x] `modules/ia/upload.ts`: política de imágenes reutilizable (solo
      `image/jpeg`, `image/png`, `image/webp`, 8 MB, firma real verificada).

### Hub

- [x] `modules/ia/proveedor.ts`: contrato `ProveedorIA` (texto, estructurado,
      imagen, capacidades por tarea).
- [x] `modules/ia/proveedores/groq.proveedor.ts`: adaptador `groq-sdk` con
      `maxRetries: 0`, timeout y mapeo de errores a `AppError`.
- [x] `modules/ia/proveedores/no-configurado.ts`: proveedor que responde 503
      `IA_NO_CONFIGURADA` cuando falta `GROQ_API_KEY` (el server arranca igual).
- [x] `modules/ia/politicas/limites.ts`: cuota por usuario (hora y día), reloj
      inyectable, en memoria.
- [x] `modules/ia/auditoria.ts`: descriptor con metadatos (tarea, modelo,
      consumo, duración, éxito) y **sin contenido**.
- [x] `modules/ia/ia.service.ts`: selección de modelo por tarea, verificación de
      capacidad, cuota, validación Zod de la salida estructurada.
- [x] `modules/ia/ia.routes.ts` + `ia.controller.ts`: `GET /ia/estado`. Sin
      esquemas de body propios en esta etapa (no hay endpoints con payload).
- [x] `modules/ia/ia.dependencies.ts` y `AppDependencies` en `app.ts`.
- [x] `env.ts`, `server/.env.example`, `docker-compose.yml` (solo `server`).
- [x] `client`: módulo `ia` en el filtro de auditoría.

### Pruebas de la etapa

- [x] `tests/ia-hub.test.ts`: selección de modelo, salida inválida, capacidad
      faltante, cuota excedida, estado del Hub.
- [x] `tests/ia-limites.test.ts`: ventanas de hora y día con reloj inyectado.
- [x] `tests/ia-upload.test.ts`: firma real, mime rechazado, tamaño excedido.
- [x] `tests/ia-routes.test.ts`: `GET /ia/estado` autenticado y sin fuga de key.
- [x] `tests/ia-auditoria.test.ts`: descriptor sin contenido y redacción de
      texto clínico.
- [x] `npm test`, `npm run typecheck`, `npm run lint` en `server`.

---

## Etapa 3 — Asistente global (implementada)

- [x] `conocimiento/*.md` curados + `indice.ts` (búsqueda por tokens y
      metadatos, listo para embeddings).
- [x] `rutas.ts`: catálogo servidor de rutas con el permiso que exige cada una
      (y las guardas de rol que `AppRoutes` apila sobre algunas).
- [x] `POST /ia/asistente`: responde solo con permisos efectivos del actor y
      enlaces validados contra el catálogo.
- [x] `GET /ia/rutas` para que el cliente consuma el catálogo. Desviación
      respecto del plan: era `POST`, pero es una lectura idempotente.
- [x] Panel del asistente en `DashboardLayout`, detrás de la preferencia local
      `curita.ia.asistente.habilitado` (en etapa 3 era `false`; etapa 3B lo
      cambia a `true`, ver decisiones arriba).
- [x] `server/tests/ia-asistente.test.ts`: prompt como datos, filtrado de
      enlaces, catálogo por permisos y auditoría sin contenido.
- [x] `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` en
      `server`; `npm run typecheck`, `npm run lint`, `npm run build` en `client`.

## Etapa 3B — Widget flotante, Markdown, Nivel 3 e historial (implementada)

- [x] `AsistenteIA.tsx` deja de ser modal: bubble flotante visible por default
      (decisión cerrada arriba), panel no bloqueante y navegación sin cerrarlo.
- [x] Indicador "Generando respuesta…" con `role="status"` y `Spinner`.
- [x] `Markdown.tsx`: listas ordenadas/viñetas, negritas, código y enlaces
      renderizados como nodos React; un enlace del modelo solo se vuelve link si
      está en el catálogo validado por el servidor. Sin `dangerouslySetInnerHTML`.
- [x] Relevancia de accesos: el prompt pide hasta 3 rutas, una por cada vista
      mencionada, y `filtrarRutasRelevantes` descarta las que no comparten
      términos con la pregunta o con la KB recuperada.
- [x] Nivel 3: `GET /ia/rutas` publica formularios declarados en el servidor
      (`formularios.ts`); `POST /ia/asistente` acepta solo `formularioId` +
      historial acotado. El modelo devuelve `campos`/`faltan`; el servidor
      filtra nombres contra el catálogo y siempre incluye la ruta del formulario.
- [x] El cliente valida cada valor con las reglas del descriptor: los inválidos
      se explican y no se aplican; los válidos se escriben en el formulario
      abierto. Nunca se guarda ni se envía automáticamente.
- [x] Formularios registrados: Paciente, Profesional, Fármaco, Lote y Receta
      (modo emisión). El registro es por contexto y solo mientras el modal está
      abierto.
- [x] Historial en `localStorage` con clave por usuario
      (`curita.ia.asistente.historial.<id>`), tope de 40 mensajes, limpieza al
      cerrar sesión y derivación por usuario para evitar fugas entre cuentas.
      Aislado de redacción, imágenes y resumen.
- [x] Desviaciones: el payload de `/ia/asistente` se extendió con `formularioId`
      e `historial` en lugar de crear un endpoint nuevo; la respuesta agrega
      `campos` y `faltan`. El historial vuelve al prompt (últimos 8 mensajes)
      como datos delimitados, no como instrucciones.
- [x] Pruebas: `tests/ia-asistente.test.ts` cubre delimitación del historial,
      filtrado por relevancia, formularios por permisos, campos inválidos
      descartados, ruta del formulario incluida y auditoría sin contenido.
      Storybook cubre Markdown, panel generando, minimizado y error.
- [x] `server`: 62 archivos / 1186 pruebas OK, `typecheck`, `lint`, `build`.
      `client`: `typecheck`, `lint`, `build` OK; quedan 10 warnings preexistentes
      de Storybook (`storybook/no-redundant-story-name`).

## Etapa 3C — Ajustes de chat y carga guiada (implementada)

- [x] El botón de Minimizar usa `Minus` (`-`), no una cruz. El acceso desde el
      header se eliminó: el único acceso es el widget flotante.
- [x] El widget sigue siendo utilizable con un modal abierto: se marca con
      `data-react-aria-top-layer` para no quedar inerte, detiene la propagación
      de puntero/clic para que React Aria no interprete el chat como clic fuera
      y su `z-index` queda por encima de `--z-index-overlay` (100000), que es la
      capa con la que HeroUI portalea los modales.
- [x] El autocompletado sigue exigiendo un formulario registrado y activo. Sin
      formulario, el chat general funciona pero no envía `formularioId` ni
      aplica campos. La sugerencia de formulario del servidor también se
      descarta cuando ya hay uno abierto.
- [x] Cada mensaje del asistente guarda los ids de `rutas` y el
      `formularioSugerido` devuelto por el servidor. Al recomponer el historial
      se sanea lo leído de `localStorage` y los accesos se renderizan en todas
      las respuestas, no solo en la última.
- [x] Carga guiada: `formularioSugerido` se agrega al esquema y al prompt. El
      servidor lo valida contra `formulariosPermitidos`, fuerza su ruta en
      `rutas` y nunca acepta un id del cliente. El botón "Cargar …" navega a la
      vista, registra la apertura pendiente del formulario y dispara un prompt
      del chat pidiendo los datos. Paciente, Profesional, Fármaco y Lote abren
      su alta; Emitir receta enfoca la búsqueda del paciente (elegir un paciente
      real sigue siendo manual).
- [x] El descriptor sugerido se suma al catálogo del cliente aunque
      `GET /ia/rutas` todavía no haya terminado de cargar.
- [x] Pruebas nuevas: catálogo de formularios en el prompt, sugerencia con
      acceso forzado a su vista y descarte de sugerencia sin permiso. Stories
      actualizados (header sin botón, carga guiada con accesos por mensaje).
- [x] Verificación: `server` 62 archivos / 1189 pruebas OK, `typecheck`, `lint`,
      `build`; `client` `typecheck`, `lint` (0 errores, 10 warnings
      preexistentes de Storybook), `build`; Prettier OK en todos los archivos
      tocados.

## Etapa 3D — Refinamientos del asistente (implementada)

- [x] Carga guiada sin obligar a pedir de a uno: el historial guarda todos los
      `faltan` del servidor y se reenvían como `camposPendientes` (y el primero
      como `campoPendiente`); el servidor los valida contra el catálogo antes de
      usarlos. Si el usuario manda un dato, se aplica al campo pendiente; si
      manda varios juntos, se aplican todos los que pasen las reglas del
      formulario, aunque el asistente todavía no los haya pedido.
- [x] `extraerValoresMensaje` reconoce primero pares etiquetados («Documento:
      123, Nombre: Juan»), luego el campo pendiente y, por último, fragmentos
      sueltos asignados por especificidad de regla. No rellena campos ya
      completos, descarta fragmentos que no validan y nunca dispara una carga o
      un guardado: si el mensaje pide confirmar/guardar, no escribe nada.
- [x] El prompt pide reconocer todos los valores recibidos, listar en `faltan`
      solo los campos requeridos que siguen sin valor y no pedir ni ejecutar
      cargar/verificar/guardar/enviar. Último paso: el prompt y un aviso del
      widget indican que ya no faltan datos y que el alta/confirmación se hace
      manualmente con el botón del formulario. La IA nunca guarda ni envía.
- [x] Fechas: `client/src/lib/ia-formularios.ts` normaliza `AAAA-MM-DD`,
      `DD-MM-AAAA` (también `/` y `.`) y fechas en palabras («quince de
      diciembre de 2000»), validando día real antes de escribir el valor ISO.
      El prompt y las descripciones de los campos lo documentan.
- [x] Permisos: `createRequirePermisosActivos` publica los roles asignados y la
      vista activa desde la BD. Si otro rol asignado habilita la acción, el
      servidor responde de forma determinista avisando del cambio de rol; si
      ninguno la habilita, usa textualmente «No hay un formulario ni una ruta
      disponible en el catálogo para esa acción.», sin rutas ni pistas. El
      cliente nunca envía roles ni permisos.
- [x] Formato: `limpiarRespuesta` convierte los saltos `\\n` literales en saltos
      reales y quita cierres `}`/`]` sobrantes antes de guardar el historial. El
      componente `Markdown` también sanea historiales anteriores.
- [x] Widget: sugerencia rotativa derivada del catálogo permitido (cambia en
      cada uso y es cliqueable) solo cuando el chat está vacío; si el asistente
      acaba de pedir un dato, el ghost text del campo de consulta muestra ese
      pedido («Ingresá Documento…») en lugar de la sugerencia. Botón `?` con
      globo de ayuda sobre modos de uso y confirmación manual, y `Trash2` para
      borrar el historial.
- [x] Pruebas nuevas: limpieza de texto, aviso de rol inactivo, aviso genérico,
      validación de pistas pendientes y reglas del prompt (varios valores,
      solo lo que falta, sin guardado). Verificación:
      `server` 62 archivos / 1196 pruebas OK, `typecheck`, `lint`, `build`;
      `client` `typecheck`, `lint` (0 errores, 10 warnings preexistentes),
      `build`; Prettier OK en todos los archivos tocados.

## Etapa 3E — Interacción controlada con formularios (implementada)

- [x] `RegistroFormularioIA` se amplía de forma opcional y retrocompatible con
      `estado()`, `ejecutar()` y `clave`. Cada formulario expone **solo las
      acciones que ya sabe hacer**; no se buscan botones por DOM ni se pasan
      callbacks arbitrarios. El `estado` se trata como dato, nunca como permiso.
- [x] `formularios.ts` declara `acciones` por formulario: `verificar` y
      `confirmar` en paciente y profesional; `confirmar` en fármaco, lote y
      receta. `accionAutomatica` decide en servidor una única acción intermedia
      (`verificar`/`siguiente`) y **nunca** devuelve `confirmar`.
- [x] Paciente y profesional ejecutan la verificación del documento como una
      consulta (misma función del botón, sin guardar). Si el documento ya es
      paciente/profesional o falla, el formulario se detiene y lo informa; la IA
      no inventa datos ni continúa.
- [x] Formateo determinista en servidor: equivalencias declaradas
      (`Hombre`/`Varón` → `Masculino`, `Médica` → `medico`, …), similitud única
      con umbral alto, capitalización solo en nombres/apellidos y correos en
      minúsculas. Ante ambigüedad se conserva el valor original. Cada cambio se
      reporta en `normalizaciones` y se muestra en el resumen del chat.
- [x] `estadoFormulario` viaja al servidor convalidado por Zod; `faltan` se
      recalcula contra el catálogo y se descartan los campos ya cargados o recién
      normalizados. El prompt recibe solo el paso y los campos faltantes como
      contexto: los valores (incluidos los clínicos) se usan en servidor para
      decidir la verificación y no se envían al modelo.
- [x] El chat muestra un resumen de los valores del formulario y un botón
      **«Sí, confirmar y guardar»**. Solo ese clic del usuario ejecuta
      `confirmar`, que termina en el `onSubmit` del formulario: el backend
      revalida identidad, permisos, hospital y payload como siempre. La IA nunca
      dispara el submit final.
- [x] Receta y lote siguen sin elegir registros reales: paciente, médico y
      fármaco se seleccionan manualmente; la IA no inventa dosis. La contraseña
      nunca sale del formulario ni entra en `estado.valores`.
- [x] Stories: nuevo caso `Confirmacion` con resumen, normalización y botón de
      confirmación; se agregan `accion` y `normalizaciones` a las respuestas de
      los stories existentes.
- [x] **Contradicción con la Etapa 3D documentada**: aquella etapa decía «no
      pedir ni ejecutar … verificar/guardar/enviar» y que el alta se hacía
      «manualmente con el botón del formulario». Ahora se ejecuta automáticamente
      la **verificación intermedia** del documento (una consulta que no guarda)
      y el alta se dispara desde un **botón del chat**, siempre después de la
      confirmación explícita del usuario. Se conservan las reglas que no
      cambiaron: nunca guardar sin confirmación, nunca elegir registros reales
      ni datos clínicos por la IA.
- [x] Verificación: `server` 62 archivos / 1201 pruebas OK, `typecheck`, `lint`,
      `build`; `client` `typecheck`, `lint` (0 errores, 10 warnings
      preexistentes de Storybook), `build`; Prettier OK en todos los archivos
      tocados.

## Etapa 4 — Asistente de redacción (implementada)

- [x] `POST /ia/redaccion` exige autenticación y el permiso de dominio
      `turnos.atender` (vista activa resuelta en servidor; sin `ia.*`). El body
      validado contiene **solo** `observacion` (3–2000 caracteres): ni id de
      turno, paciente u hospital, ni diagnóstico. No hay escritura en BD.
- [x] `redaccion.service.ts` es una feature aislada: usa el Hub con la tarea
      `redaccion`, salida estructurada estricta (`propuesta`), prompt que trata
      el texto como dato delimitado y reglas de no inventar datos, diagnósticos
      ni consejos. Limpia escapes y rechaza propuestas vacías o inválidas.
- [x] La auditoría registra solo metadatos (tarea `redaccion`, modelo, consumo,
      duración y resultado) mediante `descriptorIA`; nunca el texto clínico.
- [x] Preferencia local `curita.ia.redaccion.habilitado`, **default `true`**
      (decisión 2), configurable en Configuración junto al asistente. No modifica
      permisos ni comparte el historial del chat. La opción solo se muestra con
      el rol `MEDICO` asignado; `POST /ia/redaccion` verifica ese rol en BD
      además de `turnos.atender`.
- [x] `AtencionReporte` muestra el botón «Mejorar redacción» y la propuesta en
      un bloque aparte con «Usar propuesta»/«Descartar». El textarea conserva el
      texto original hasta que el usuario aplica la propuesta con un clic; se
      descarta la propuesta al editar la observación, marcar «Sin observaciones»
      o cambiar de turno.
- [x] Stories: `PropuestaDeIA` y `ErrorDeRedaccion`; se agregan los callbacks de
      redacción a los args del story existente.
- [x] Verificación: `server` 63 archivos / 1210 pruebas OK, `typecheck`, `lint`,
      `build`; `client` `typecheck`, `lint` (0 errores, 10 warnings
      preexistentes de Storybook), `build`; Prettier OK en todos los archivos
      tocados. No se probó el modelo real: el proveedor se inyecta fake en las
      pruebas.

## Etapa 5 — Imágenes de lotes (implementada)

- [x] `POST /ia/lotes/imagen` repite los mismos gates de `POST /lotes`:
      autenticación, hospital del body (`loteRequireHospital`), rol de
      administración de farmacia (`loteRequireAdmin`), permiso `lotes.recibir`
      y rol `FARMACEUTA` asignado. El multipart (`hospitalId` + `imagen`) se
      valida antes de autorizar; la imagen se acepta solo en memoria, con firma
      real JPEG/PNG/WEBP y tope de tamaño. No se persiste ni se envía el hospital
      al modelo.
- [x] `imagen-lote.service.ts` usa la tarea `imagen` del Hub con salida
      estructurada estricta: código, cantidad, fechas y texto del fármaco. Lo
      ilegible, ambiguo (`1,5`, año de dos cifras, fecha imposible, saltos de
      línea) o inválido para el dominio (fabricación futura) queda `null`; el
      prompt trata el contenido de la foto como dato y prohíbe elegir fármacos.
- [x] La auditoría registra solo metadatos (tarea `imagen`, modelo, consumo,
      duración y resultado) mediante `descriptorIA`: nunca la imagen ni los
      campos leídos.
- [x] Preferencia local `curita.ia.imagen-lotes.habilitado`, **default `true`**,
      configurable en Configuración. La opción solo se muestra con el rol
      `FARMACEUTA` asignado; el endpoint verifica ese rol en BD además de los
      gates de `POST /lotes`. El botón solo aparece al dar de alta, nunca al
      editar un lote, y no comparte catálogo ni historial con el asistente.
- [x] `LoteFormModal` muestra los campos leídos en un bloque aparte con
      «Usar campos» / «Descartar». El formulario conserva sus valores hasta el
      clic explícito; los campos `null` no sobrescriben y el fármaco se elige
      siempre manualmente. El alta la hace el submit existente a `POST /lotes`.
- [x] Además de adjuntar un archivo, el alta permite usar la cámara del
      dispositivo: `getUserMedia` pide permiso, muestra una vista previa y
      captura una foto JPEG escalada que queda como archivo pendiente. Si se
      rechaza el permiso, no hay cámara o el navegador no lo soporta, se informa
      y la carga por archivo sigue disponible. La foto no se envía hasta
      «Leer imagen».
- [x] Si el modelo de visión no está disponible (`IA_CAPACIDAD_NO_DISPONIBLE`,
      `IA_NO_CONFIGURADA`, `IA_LIMITE_PROVEEDOR`) se informa y se habilita la
      carga manual, sin reintentos automáticos del hook.
- [x] Stories: `CamposLeidosPorIA` e `IASinModelo`.
- [x] Verificación: `server` 65 archivos / 1239 pruebas OK, `typecheck`, `lint`,
      `build`; `client` `typecheck`, `lint` (0 errores, 10 warnings
      preexistentes de Storybook), `build`; Prettier OK en todos los archivos
      tocados. No se probó el modelo real: el proveedor se inyecta fake en las
      pruebas.

## Etapa 5B — Configuración y perfil (implementada)

- [x] `GET /auth/me` publica campos ya existentes en la BD: teléfono,
      fecha de nacimiento, sexo, domicilio, obra social (solo con rol
      `PACIENTE`) y matrículas activas filtradas por los roles asignados
      (`medico`, `enfermero`, `farmaceuta`). Se usan TODOS los roles activos,
      no el rol seleccionado; el JWT sigue llevando solo `sub`.
- [x] `PATCH /auth/perfil` acepta únicamente `email`, `teléfono` y `obra social`
      junto a la contraseña actual. La obra social se escribe en la ficha de
      paciente y se rechaza con 403 si la cuenta no tiene el rol `PACIENTE`.
      Zod descarta `nombre`, `apellido`, `numeroDocumento` y matrículas: la API
      no permite cambiarlos desde el perfil. La edición administrativa sigue
      limitada al `PATCH /usuarios/:id` existente (nombre/apellido); DNI y
      matrículas no se editan, solo se registran en el alta.
- [x] `Configuración` centra el contenedor (`mx-auto max-w-5xl`) y usa el mismo
      estilo de tabs que Farmacia. El panel de perfil muestra los atributos en
      `placeholder` y requiere «Editar» antes de «Guardar»; «Editar» desaparece
      hasta que se guarda o se cancela. Si el servidor rechaza, el formulario
      sigue abierto para mostrar los errores por campo. La contraseña nunca se
      muestra como placeholder.
- [x] Las opciones de IA del panel se filtran por roles asignados: `MEDICO`
      ve redacción, `FARMACEUTA` ve lectura de imágenes y `PACIENTE` no ve
      ninguna. Los botones en la atención y en el alta de lotes aplican el mismo
      gate; el servidor lo verifica de nuevo.

## Etapa 6 — Resumen clínico (implementada)

- [x] `POST /ia/resumen` exige autenticación, el permiso de dominio
      `historial.ver` y el mismo gate de recepción que la pantalla del historial.
      El body validado contiene solo `pacienteId` y `hospitalId` opcional: el
      cliente nunca envía datos clínicos, roles ni permisos.
- [x] `historialRequireActorBody` (variante por body de `historialRequireActor`)
      resuelve el actor y el hospital activo con las mismas reglas de rol y
      alcance que `GET /pacientes/:idPersona/historial`.
- [x] `resumen.service.ts` es una feature aislada: llama a
      `HistorialService.obtener(actor, pacienteId, 'clinico')` para leer los datos
      reales **antes** de invocar al modelo, de modo que el gate y el filtro
      clínico del dominio se aplican sobre la fuente y no sobre el navegador.
- [x] El contexto enviado al modelo se acota en servidor (edad, sexo, obra
      social, totales y últimas consultas, condiciones, estudios y recetas) y
      omite nombre, documento, contacto e identificadores. Los textos se
      recortan y el bloque `<historial>` se delimita como dato: su contenido
      nunca se interpreta como instrucciones.
- [x] Salida estructurada estricta con categorías (`titulo` + `items`). El prompt
      prohíbe crear diagnósticos, hipótesis, recomendaciones o datos ausentes;
      solo organiza lo ya registrado. El servidor limpia escapes, deduplica,
      recorta topes y rechaza una salida inválida con
      `IA_RESPUESTA_INVALIDA`.
- [x] Si no hay consultas, condiciones, estudios ni recetas, responde una
      categoría informativa sin llamar al modelo ni consumir cuota.
- [x] La auditoría registra solo metadatos (tarea `resumen`, modelo, consumo,
      duración y resultado) mediante `descriptorIA`; nunca categorías, textos ni
      datos clínicos. No hay escritura en BD.
- [x] Preferencia local `curita.ia.resumen.habilitado`, **default `true`**,
      configurable en Configuración. La opción solo se muestra a roles con
      `historial.ver` (`MEDICO`, `ENFERMERO`, `HOSPITAL_ADMIN`, `SUPER_ADMIN`);
      `PACIENTE` no la ve.
- [x] `ResumenClinicoIA` se muestra **sobre** el historial en `AtencionMedica`
      sin reemplazarlo: el historial completo sigue visible debajo. Permite
      generar, regenerar y descartar; el estado se limpia al cambiar de turno y
      un resultado viejo no se muestra sobre otro paciente. Si el modelo no está
      disponible (`IA_CAPACIDAD_NO_DISPONIBLE`, `IA_NO_CONFIGURADA`,
      `IA_LIMITE_PROVEEDOR`) se informa y el historial sigue disponible.
- [x] Stories: `Default`, `ConResumen`, `Generando`, `SinModelo` y `ConError`.
- [x] Pruebas: `tests/ia-resumen.test.ts` cubre lectura con actor y alcance
      clínico, minimización del contexto, delimitación como dato, ausencia de
      datos clínicos, normalización de categorías, salida inválida, gate de
      recepción, permiso `historial.ver`, autenticación y auditoría sin
      contenido clínico.
- [x] Verificación: `server` 66 archivos / 1251 pruebas OK, `typecheck`, `lint`,
      `build`; `client` `typecheck`, `lint` (0 errores, 10 warnings
      preexistentes de Storybook), `build`; Prettier OK en todos los archivos
      tocados. No se probó el modelo real: el proveedor se inyecta fake en las
      pruebas.

## Etapa 7 — Integración y pruebas (implementada)

- [x] Nuevo `server/tests/ia-integracion.test.ts` (17 pruebas) con los servicios
      reales de las cuatro features compartiendo un Hub real, proveedor fake y
      los middlewares de autorización reales (`createRequirePermiso`,
      `createRequirePermisosActivos`, `createRequireRolAsignadoIA` y
      `createRequireActor` con `historialOpcionesBody` y `loteOpciones`).
- [x] Autorización cruzada: se ignoran `rol`, `permisos` e historial enviados
      por el cliente; el rol asignado no habilita si la vista activa no
      corresponde (incluye sugerencia `ROL_NO_SELECCIONADO`); una vista del
      header que no es asignación real se rechaza; se exige el permiso de
      dominio además del rol asignado; se respeta el hospital de la vista y el
      gate de recepción del historial antes de llamar al modelo. También se
      cubre que `PACIENTE` no accede a redacción, imágenes ni resumen, y que su
      catálogo del asistente queda acotado a su vista propia.
- [x] Aislamiento entre features: el resumen ignora `historial`, diagnósticos y
      `categorias` del cliente y usa el historial real; la redacción no recibe
      historial del asistente, pregunta, formulario ni estado del formulario; la
      imagen ignora texto clínico extra y solo envía la imagen validada; cada
      feature usa su propia tarea del Hub.
- [x] Fallo del proveedor: `mapearErrorGroq` traduce 401/403, 429, 400, 500,
      timeout y errores desconocidos sin filtrar credenciales ni detalles
      internos; un fallo 502 se propaga igual en asistente, redacción, resumen e
      imagen sin incluir pregunta, observación, diagnóstico ni base64.
- [x] Cuota compartida: es por usuario y la consumen todas las features (una
      llamada agota `porHora: 1` y la siguiente feature responde 429
      `IA_CUOTA_EXCEDIDA` sin volver a llamar al proveedor).
- [x] Redacción de datos sensibles: la auditoría de las cuatro features registra
      solo tarea, modelo, consumo, duración y resultado; no contiene pregunta,
      observación, historia clínica, campos leídos ni base64 de la imagen.
- [x] Se exportó `historialOpcionesBody` desde
      `historial.dependencies.ts` para que la prueba use exactamente la misma
      configuración de roles y alcance que producción (sin cambios de contrato).
- [x] `server`: 67 archivos / 1268 pruebas OK; `typecheck`, `lint` y `build` OK.
      `client`: sin cambios en la etapa; `typecheck`, `lint`, `build` y Prettier
      verificados.

## Etapa 8 — Documentación y deuda diferida (implementada)

- [x] Nueva referencia técnica `docs/guias/hub-ia.md`: principios, arquitectura
      por capas, endpoints y middlewares, datos que viajan al proveedor por
      feature, variables de entorno con defaults, cuota, códigos de error,
      pruebas y deuda conocida. Verificada contra el código del working tree.
- [x] `docs/guias/guia-sistema-y-demo.md` actualizada: se agregó el resumen
      clínico a la tabla de capacidades, se corrigieron los defaults (todas las
      features arrancan en `true`), se documentaron los cuatro modelos y las
      variables de entorno, se corrigió el límite de imágenes (una por request,
      no tres) y se sumó el resumen al guion de la atención médica. Se eliminó la
      nota que decía que el resumen estaba pendiente.
- [x] `README.md`: sección «IA (opcional)» con la ubicación de la
      configuración, el comportamiento sin key y los enlaces a la referencia,
      la guía de demo y el plan.
- [x] **Deuda 1 — preferencias server-side**: documentado que las preferencias
      `curita.ia.*` viven en `localStorage`, son por navegador y no se
      sincronizan. La evolución propuesta es una tabla `preferencia_usuario`, que
      hoy **no existe**; crearla requiere esquema, migración, endpoints y
      pruebas. No se implementó.
- [x] **Deuda 2 — `POST /consultorios` sin permiso propio**: documentado que la
      ruta se protege con `authenticate`, `requireHospital` y `requireAdmin`
      (`HOSPITAL_ADMIN`, `SUPER_ADMIN`, `FARMACEUTA`), sin un permiso de dominio
      como `turnos.gestionar`. Es un gap preexistente, ajeno al Hub de IA. No se
      cambió el contrato.
- [x] **Deuda 3 — auditoría de intentos fallidos del proveedor**: documentado
      que el middleware de auditoría persiste solo respuestas `2xx`/`3xx`. El
      controller marca `exito: false`, pero un `502`, `504` o `429` no llega a la
      tabla. Registrarlos exige un cambio explícito, manteniendo la regla de no
      guardar contenido. No se implementó.
- [x] Deuda adicional documentada: cuota en memoria por proceso (no compartida
      entre instancias) y ausencia de prueba e2e contra el modelo real; el
      proveedor fake cubre contrato y prompts.
- [x] Verificación: solo cambios de documentación. Prettier OK en `README.md`,
      `docs/guias/hub-ia.md`, `docs/guias/guia-sistema-y-demo.md` y este plan.
      Las suites de `server` y `client` quedaron verdes en la etapa 7
      (`server`: 67 archivos / 1268 pruebas; `client`: `typecheck`, `lint` con 0
      errores y `build`).
