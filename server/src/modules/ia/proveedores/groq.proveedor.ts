import Groq from 'groq-sdk';

import { AppError } from '../../../lib/http-error.js';
import type {
  ImagenIA,
  MensajeIA,
  ProveedorIA,
  ResultadoIA,
  SolicitudEstructurada,
  TareaIA,
  UsoIA,
} from '../proveedor.js';

type ParametrosGroq = Parameters<Groq['chat']['completions']['create']>[0];
type MensajesGroq = ParametrosGroq['messages'];

export type GroqProveedorConfig = {
  apiKey?: string;
  /** Modelo por tarea. `null` deshabilita la tarea (p. ej. vision sin modelo). */
  modelos: Record<TareaIA, string | null>;
  timeoutMs: number;
  maxTokensSalida: number;
};

function aMensajes(mensajes: MensajeIA[], imagen?: ImagenIA): MensajesGroq {
  return mensajes.map((mensaje) => {
    if (mensaje.rol === 'sistema') {
      return { role: 'system', content: mensaje.contenido };
    }
    if (mensaje.rol === 'asistente') {
      return { role: 'assistant', content: mensaje.contenido };
    }
    if (!imagen) {
      return { role: 'user', content: mensaje.contenido };
    }
    // La imagen viaja como data URL: el archivo nunca se publica ni se guarda.
    return {
      role: 'user',
      content: [
        { type: 'text', text: mensaje.contenido },
        {
          type: 'image_url',
          image_url: { url: `data:${imagen.mime};base64,${imagen.base64}` },
        },
      ],
    };
  }) as MensajesGroq;
}

function estadoHttp(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : undefined;
}

function esTimeout(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const nombre = (error as { name?: unknown }).name;
  return nombre === 'AbortError' || nombre === 'APIConnectionTimeoutError';
}

/**
 * Traduce el error del SDK a un `AppError` con codigo estable. Nunca propaga
 * el mensaje crudo del proveedor: puede incluir detalles internos.
 */
export function mapearErrorGroq(error: unknown): AppError {
  if (error instanceof AppError) return error;

  const status = estadoHttp(error);
  if (status === 401 || status === 403) {
    return new AppError(
      503,
      'IA_NO_CONFIGURADA',
      'El servicio de IA no está configurado correctamente.',
    );
  }
  if (status === 429) {
    return new AppError(
      429,
      'IA_LIMITE_PROVEEDOR',
      'El servicio de IA alcanzó su límite de uso. Probá más tarde.',
    );
  }
  if (status === 400) {
    return new AppError(
      502,
      'IA_RESPUESTA_INVALIDA',
      'El servicio de IA no pudo procesar la solicitud.',
    );
  }
  if (status !== undefined && status >= 500) {
    return new AppError(
      502,
      'IA_PROVEEDOR_NO_DISPONIBLE',
      'El servicio de IA no está disponible en este momento.',
    );
  }
  if (esTimeout(error)) {
    return new AppError(
      504,
      'IA_TIMEOUT',
      'El servicio de IA tardó demasiado en responder.',
    );
  }
  return new AppError(
    502,
    'IA_PROVEEDOR_NO_DISPONIBLE',
    'El servicio de IA no está disponible en este momento.',
  );
}

export function createGroqProveedor(config: GroqProveedorConfig): ProveedorIA {
  const configurado = Boolean(config.apiKey);
  const cliente = config.apiKey
    ? new Groq({
        apiKey: config.apiKey,
        timeout: config.timeoutMs,
        // Sin reintentos ocultos: cada reintento cuesta cuota del proveedor.
        maxRetries: 0,
      })
    : null;

  function modeloDe(tarea: TareaIA): string | null {
    return config.modelos[tarea] ?? null;
  }

  function soporta(tarea: TareaIA): boolean {
    return configurado && modeloDe(tarea) !== null;
  }

  function exigirModelo(tarea: TareaIA): string {
    const modelo = modeloDe(tarea);
    if (!configurado || !modelo) {
      throw new AppError(
        503,
        'IA_CAPACIDAD_NO_DISPONIBLE',
        'La función de IA no está disponible en este momento.',
      );
    }
    return modelo;
  }

  function exigirCliente(): Groq {
    if (!cliente) {
      throw new AppError(
        503,
        'IA_NO_CONFIGURADA',
        'El servicio de IA no está configurado.',
      );
    }
    return cliente;
  }

  function usoDe(completion: {
    usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
  }): UsoIA {
    return {
      tokensEntrada: completion.usage?.prompt_tokens ?? 0,
      tokensSalida: completion.usage?.completion_tokens ?? 0,
    };
  }

  function contenidoDe(completion: {
    choices?: { message?: { content?: string | null } }[];
  }): string {
    const contenido = completion.choices?.[0]?.message?.content;
    if (typeof contenido !== 'string' || contenido.trim() === '') {
      throw new AppError(
        502,
        'IA_RESPUESTA_INVALIDA',
        'El servicio de IA devolvió una respuesta vacía.',
      );
    }
    return contenido;
  }

  return {
    nombre: 'groq',
    configurado,
    soporta,
    modeloDe,

    async generarTexto(solicitud) {
      const modelo = exigirModelo(solicitud.tarea);
      const groq = exigirCliente();
      try {
        const completion = await groq.chat.completions.create({
          model: modelo,
          messages: aMensajes(solicitud.mensajes),
          temperature: solicitud.temperatura ?? 0.2,
          max_completion_tokens:
            solicitud.maxTokensSalida ?? config.maxTokensSalida,
        });
        return {
          valor: contenidoDe(completion),
          modelo,
          uso: usoDe(completion),
        } satisfies ResultadoIA<string>;
      } catch (error) {
        throw mapearErrorGroq(error);
      }
    },

    async generarEstructurado(solicitud: SolicitudEstructurada) {
      const modelo = exigirModelo(solicitud.tarea);
      const groq = exigirCliente();
      try {
        const completion = await groq.chat.completions.create({
          model: modelo,
          messages: aMensajes(solicitud.mensajes, solicitud.imagen),
          temperature: solicitud.temperatura ?? 0,
          max_completion_tokens:
            solicitud.maxTokensSalida ?? config.maxTokensSalida,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: solicitud.nombreEsquema,
              strict: true,
              schema: solicitud.esquemaJson,
            },
          },
        });

        const crudo = contenidoDe(completion);
        let valor: unknown;
        try {
          valor = JSON.parse(crudo);
        } catch {
          throw new AppError(
            502,
            'IA_RESPUESTA_INVALIDA',
            'El servicio de IA devolvió un formato inesperado.',
          );
        }

        return {
          valor,
          modelo,
          uso: usoDe(completion),
        } satisfies ResultadoIA<unknown>;
      } catch (error) {
        throw mapearErrorGroq(error);
      }
    },
  };
}
