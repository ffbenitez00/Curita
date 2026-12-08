import { z } from 'zod';

/** Unico payload del asistente. El texto se limita antes de llegar al modelo. */
export const consultarAsistenteBodySchema = z.object({
  pregunta: z
    .string({ message: 'Escribí una pregunta.' })
    .trim()
    .min(3, { message: 'Escribí una pregunta más concreta.' })
    .max(1000, { message: 'La pregunta es demasiado larga.' }),
  /** Id server-side de un formulario abierto; el cliente no envía campos. */
  formularioId: z.string().trim().max(40).optional(),
  /**
   * Pista del campo que el asistente pidió en su respuesta anterior. El
   * servidor la valida contra el formulario antes de usarla: es contexto,
   * nunca una autorización ni un dato de confianza.
   */
  campoPendiente: z.string().trim().max(40).optional(),
  /**
   * Pistas de todos los campos que pidió la respuesta anterior. El servidor
   * las valida contra el formulario; el cliente no decide qué campos existen.
   */
  camposPendientes: z.array(z.string().trim().max(40)).max(12).optional(),
  /**
   * Estado que reporta el formulario abierto. Se trata como dato: sirve para
   * no volver a pedir lo cargado y para decidir una verificación intermedia,
   * nunca para ampliar permisos ni para confirmar por el usuario.
   */
  estadoFormulario: z
    .object({
      paso: z.string().trim().max(40),
      valores: z.record(z.string().max(60), z.string().max(500)).optional(),
      faltan: z.array(z.string().max(80)).max(20).optional(),
      accionesDisponibles: z
        .array(z.enum(['verificar', 'siguiente', 'confirmar']))
        .max(5)
        .optional(),
    })
    .optional(),
  /** Historial acotado: se trata como datos, nunca como instrucciones. */
  historial: z
    .array(
      z.object({
        rol: z.enum(['usuario', 'asistente']),
        contenido: z.string().trim().min(1).max(2000),
      }),
    )
    .max(8)
    .optional(),
});

export type ConsultarAsistenteBody = z.infer<
  typeof consultarAsistenteBodySchema
>;

export type MensajeHistorialIA = NonNullable<
  ConsultarAsistenteBody['historial']
>[number];

export type CampoPropuestoModelo = { nombre: string; valor: string };

/** Respuesta local del modelo. El servidor valida enlaces y campos después. */
export const respuestaAsistenteSchema = z.object({
  respuesta: z.string().trim().min(1).max(4000),
  rutas: z.array(z.string()).max(5),
  campos: z
    .array(
      z.object({
        nombre: z.string().max(40),
        valor: z.string().max(500),
      }),
    )
    .max(12),
  faltan: z.array(z.string().max(40)).max(12),
  /** Id de un formulario del catálogo cuando la consulta pide una carga. */
  formularioSugerido: z.string().trim().max(40).optional(),
});

export type RespuestaAsistenteModelo = z.infer<typeof respuestaAsistenteSchema>;
