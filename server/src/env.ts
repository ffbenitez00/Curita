import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret && process.env.NODE_ENV === 'production') {
  throw new Error('Falta la variable de entorno JWT_SECRET.');
}

/** Entero desde el entorno: un valor vacio o invalido cae al default. */
function entero(valor: string | undefined, porDefecto: number): number {
  if (valor === undefined || valor.trim() === '') return porDefecto;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : porDefecto;
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgres://curita:curita@localhost:5432/curita',
  jwtSecret: jwtSecret ?? 'curita-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  /**
   * Directorio de archivos institucionales. Cada logo vive en una carpeta
   * opaca (`<token>/hospital-logo.png`) y se expone en `/logos` via
   * `express.static`. En Docker se monta como volumen.
   */
  uploadsDir: process.env.UPLOADS_DIR ?? './uploads/logos',
  /**
   * Directorio privado de adjuntos de estudios. No se sirve con
   * `express.static`: la descarga pasa por un endpoint autenticado.
   */
  estudiosDir: process.env.ESTUDIOS_DIR ?? './uploads/estudios',
  /**
   * Hub de IA. La API key vive **solo** aca: nunca viaja al cliente, ni se
   * hornea en la imagen de Docker. Sin key, el servidor arranca igual y los
   * endpoints de IA responden 503.
   *
   * Los modelos se separan por tarea porque no todos los modelos sirven para
   * todo: el de vision (`GROQ_MODEL_VISION`) es distinto del de texto. Un valor
   * vacio deshabilita esa tarea.
   */
  ia: {
    groqApiKey: process.env.GROQ_API_KEY,
    modelos: {
      asistente: process.env.GROQ_MODEL ?? 'openai/gpt-oss-120b',
      redaccion: process.env.GROQ_MODEL_REDACCION ?? 'openai/gpt-oss-20b',
      resumen: process.env.GROQ_MODEL_RESUMEN ?? 'openai/gpt-oss-120b',
      imagen: process.env.GROQ_MODEL_VISION ?? 'qwen/qwen3.8-27b',
    },
    timeoutMs: entero(process.env.IA_TIMEOUT_MS, 30_000),
    maxTokensSalida: entero(process.env.IA_MAX_TOKENS_SALIDA, 1024),
    maxCaracteresEntrada: entero(process.env.IA_MAX_CARACTERES_ENTRADA, 12_000),
    imagenMaxBytes: entero(process.env.IA_IMAGEN_MAX_BYTES, 8 * 1024 * 1024),
    limites: {
      porHora: entero(process.env.IA_LIMITE_POR_HORA, 20),
      porDia: entero(process.env.IA_LIMITE_POR_DIA, 100),
    },
  },
};
