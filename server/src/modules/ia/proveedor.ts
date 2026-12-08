/**
 * Contrato del proveedor de IA.
 *
 * El Hub solo conoce esta interfaz: cambiar de proveedor es escribir otro
 * adaptador, no tocar las features. Ningun tipo de aca menciona un proveedor
 * concreto ni expone credenciales.
 */

/** Tarea de negocio que consume el modelo. Define que modelo se usa. */
export type TareaIA = 'asistente' | 'redaccion' | 'resumen' | 'imagen';

export type RolMensaje = 'sistema' | 'usuario' | 'asistente';

export type MensajeIA = {
  rol: RolMensaje;
  contenido: string;
};

/** Imagen ya validada y codificada por el Hub. Nunca se persiste. */
export type ImagenIA = {
  base64: string;
  mime: string;
};

export type UsoIA = {
  tokensEntrada: number;
  tokensSalida: number;
};

export type ResultadoIA<T> = {
  valor: T;
  modelo: string;
  uso: UsoIA;
};

export type SolicitudTexto = {
  tarea: TareaIA;
  mensajes: MensajeIA[];
  temperatura?: number;
  maxTokensSalida?: number;
};

export type SolicitudEstructurada = SolicitudTexto & {
  /** Nombre del esquema que viaja al proveedor. */
  nombreEsquema: string;
  /**
   * JSON Schema en modo `strict`: todos los campos en `required` y
   * `additionalProperties: false` en cada objeto. Lo provee la feature.
   */
  esquemaJson: Record<string, unknown>;
  imagen?: ImagenIA;
};

export interface ProveedorIA {
  /** Identificador para diagnostico y auditoria (`groq`, `no-configurado`). */
  readonly nombre: string;
  /** `false` si falta configuracion: el Hub responde 503 sin llamar afuera. */
  readonly configurado: boolean;
  /** `true` si la tarea tiene modelo asignado y el proveedor esta listo. */
  soporta(tarea: TareaIA): boolean;
  modeloDe(tarea: TareaIA): string | null;
  generarTexto(solicitud: SolicitudTexto): Promise<ResultadoIA<string>>;
  generarEstructurado(
    solicitud: SolicitudEstructurada,
  ): Promise<ResultadoIA<unknown>>;
}
