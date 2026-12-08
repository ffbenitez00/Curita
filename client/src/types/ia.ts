/** Ruta estática del dashboard validada por el servidor. */
export type RutaIA = {
  id: string;
  titulo: string;
  descripcion: string;
  permiso: string | null;
  /** Guardas de rol que la ruta tiene además del permiso. */
  roles: string[] | null;
};

export type ReglaCampoIA =
  | 'texto'
  | 'email'
  | 'entero'
  | 'fecha'
  | 'fecha-futura'
  | 'opcion'
  | 'documento';

/** Descriptor del servidor: el cliente no inventa campos ni reglas. */
export type CampoFormularioIA = {
  nombre: string;
  etiqueta: string;
  regla: ReglaCampoIA;
  requerido?: boolean;
  maxLength?: number;
  min?: number;
  opciones?: string[];
  descripcion?: string;
  /** Formato determinista declarado por el servidor. */
  formato?: 'titulo';
  /** Equivalentes declarados para una opción del catálogo. */
  equivalencias?: Record<string, string>;
};

/** Acciones que un formulario ya sabe ejecutar y expone al asistente. */
export type AccionFormularioIA = 'verificar' | 'siguiente' | 'confirmar';

export type FormularioIA = {
  id: string;
  titulo: string;
  /** Ruta del catálogo servidor que abre el formulario. */
  ruta: string;
  /** Permiso de gestión que el servidor revalida para ofrecer el alta. */
  permiso: string;
  campos: CampoFormularioIA[];
  /** Solo acciones declaradas por el servidor para este formulario. */
  acciones?: AccionFormularioIA[];
};

/**
 * Estado que el formulario abierto reporta al asistente. Es un dato: sirve
 * para no volver a pedir lo cargado y para decidir una verificación intermedia.
 * Nunca autoriza a guardar: el alta siempre requiere confirmación del usuario.
 */
export type EstadoFormularioIA = {
  /** Fase visible del formulario (`documento`, `datos`, …). */
  paso: string;
  /** Valores cargados, sin contraseñas ni datos clínicos. */
  valores: Record<string, string>;
  /** Nombres internos de los campos que todavía faltan. */
  faltan: string[];
  /** Acciones que el formulario puede ejecutar ahora mismo. */
  accionesDisponibles: AccionFormularioIA[];
};

export type NormalizacionCampoIA = {
  nombre: string;
  etiqueta: string;
  original: string;
  valor: string;
};

export type CatalogoRutasIA = {
  rutas: RutaIA[];
  formularios: FormularioIA[];
};

/** Dato mínimo para ofrecer el acceso y abrir el formulario sugerido. */
export type FormularioSugeridoIA = Pick<FormularioIA, 'id' | 'titulo' | 'ruta'>;

export type MensajeHistorialIA = {
  rol: 'usuario' | 'asistente';
  contenido: string;
};

export type MensajeChatIA = MensajeHistorialIA & {
  id: string;
  /** Ids del catálogo: se resuelven contra las rutas vigentes al renderizar. */
  rutas?: string[];
  /** Carga guiada ofrecida en esa respuesta. */
  formulario?: FormularioSugeridoIA;
  /** Nombres de campos (del catálogo) que el asistente pidió en ese mensaje. */
  faltan?: string[];
  /** Cambios deterministas que aplicó el servidor a los valores. */
  normalizaciones?: NormalizacionCampoIA[];
};

export type CampoAplicadoIA = { nombre: string; valor: string };

export type RespuestaAsistente = {
  respuesta: string;
  /** Enlaces ya filtrados por el servidor según el rol activo. */
  rutas: RutaIA[];
  /** Campos validados por el servidor; el cliente valida además el valor. */
  campos: CampoAplicadoIA[];
  /** Etiquetas legibles de los datos que faltan. */
  faltan: string[];
  /** Formulario del catálogo para iniciar una carga guiada. */
  formularioSugerido: FormularioIA | null;
  /** Acción intermedia decidida por el servidor; nunca es `confirmar`. */
  accion: AccionFormularioIA | null;
  /** Cambios deterministas aplicados por el servidor antes de validar. */
  normalizaciones: NormalizacionCampoIA[];
};

export type ConsultarAsistenteInput = {
  pregunta: string;
  formularioId?: string;
  /** Campo declarado por el servidor al que responde este mensaje. */
  campoPendiente?: string;
  /** Todos los campos que pidió la respuesta anterior. */
  camposPendientes?: string[];
  /** Estado del formulario abierto; el servidor lo trata como dato. */
  estadoFormulario?: EstadoFormularioIA;
  historial?: MensajeHistorialIA[];
};

/**
 * Redacción: solo el texto de la observación. No se envían ids, paciente ni
 * diagnóstico; la vista activa se resuelve en el servidor.
 */
export type RedactarObservacionInput = { observacion: string };

export type RespuestaRedaccion = {
  /** Propuesta aparte: el texto original nunca se reemplaza automáticamente. */
  propuesta: string;
};

/** Campos leídos de una imagen de lote; `null` = ilegible o ambiguo. */
export type CamposLoteExtraidos = {
  /** `(02)` GTIN-14; permite resolver el fármaco en el catálogo. */
  gtin: string | null;
  codigoLote: string | null;
  cantidad: number | null;
  fechaFabricacion: string | null;
  fechaVencimiento: string | null;
  /** Texto leído para buscar; la IA nunca elige un fármaco del catálogo. */
  nombreFarmaco: string | null;
};

export type RespuestaImagenLote = {
  campos: CamposLoteExtraidos;
};

/**
 * Resumen clínico: solo se envía el paciente y el hospital activo. El servidor
 * vuelve a leer el historial con el mismo gate de recepción; el cliente nunca
 * manda datos clínicos para resumir.
 */
export type ResumenClinicoInput = {
  pacienteId: string;
  hospitalId?: string;
};

export type CategoriaResumenIA = {
  titulo: string;
  items: string[];
};

export type RespuestaResumen = {
  categorias: CategoriaResumenIA[];
};
