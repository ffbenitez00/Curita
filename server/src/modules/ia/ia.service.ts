import type { ZodType } from 'zod';

import { AppError } from '../../lib/http-error.js';
import type {
  ImagenIA,
  MensajeIA,
  ProveedorIA,
  TareaIA,
  UsoIA,
} from './proveedor.js';
import type { EstadoCuota, PoliticaLimites } from './politicas/limites.js';

/**
 * Hub de IA.
 *
 * Centraliza lo comun a todas las features: seleccion de modelo por tarea,
 * cuota de uso, validacion de la salida y medicion. **No** contiene logica de
 * ninguna feature: no arma prompts, no conoce pacientes, lotes ni rutas.
 */

export type TareaTexto = Extract<
  TareaIA,
  'asistente' | 'redaccion' | 'resumen'
>;

export type EstadoIa = {
  configurado: boolean;
  proveedor: string;
  modelos: Record<TareaIA, string | null>;
  capacidades: Record<TareaIA, boolean>;
  cuota: EstadoCuota;
};

export type SolicitudTextoIA = {
  usuarioId: string;
  tarea: TareaTexto;
  mensajes: MensajeIA[];
  temperatura?: number;
  maxTokensSalida?: number;
};

export type SolicitudEstructuradaIA<T> = {
  usuarioId: string;
  tarea: TareaIA;
  mensajes: MensajeIA[];
  /** Nombre del esquema que viaja al proveedor. */
  nombreEsquema: string;
  /** JSON Schema `strict` de la feature. */
  esquemaJson: Record<string, unknown>;
  /** Validacion local de la respuesta: el proveedor no es la autoridad. */
  validador: ZodType<T>;
  imagen?: ImagenIA;
  temperatura?: number;
  maxTokensSalida?: number;
};

export type RespuestaTextoIA = {
  texto: string;
  modelo: string;
  uso: UsoIA;
  duracionMs: number;
};

export type RespuestaEstructuradaIA<T> = {
  valor: T;
  modelo: string;
  uso: UsoIA;
  duracionMs: number;
};

export type IaServiceDependencies = {
  proveedor: ProveedorIA;
  limites: PoliticaLimites;
  /** Tope de caracteres de entrada, sumando todos los mensajes. */
  maxCaracteresEntrada: number;
};

export interface IaService {
  estado(usuarioId: string): EstadoIa;
  generarTexto(input: SolicitudTextoIA): Promise<RespuestaTextoIA>;
  generarEstructurado<T>(
    input: SolicitudEstructuradaIA<T>,
  ): Promise<RespuestaEstructuradaIA<T>>;
}

function capacidadNoDisponible(): AppError {
  return new AppError(
    503,
    'IA_CAPACIDAD_NO_DISPONIBLE',
    'La función de IA no está disponible en este momento.',
  );
}

export function createIaService({
  proveedor,
  limites,
  maxCaracteresEntrada,
}: IaServiceDependencies): IaService {
  function exigirSolicitud(mensajes: MensajeIA[]) {
    if (mensajes.length === 0) {
      throw new AppError(
        400,
        'IA_SOLICITUD_INVALIDA',
        'La solicitud de IA está vacía.',
      );
    }
    const caracteres = mensajes.reduce(
      (total, mensaje) => total + mensaje.contenido.length,
      0,
    );
    if (caracteres > maxCaracteresEntrada) {
      throw new AppError(
        413,
        'IA_SOLICITUD_DEMASIADO_GRANDE',
        'El texto enviado a la IA es demasiado largo.',
      );
    }
  }

  function exigirCapacidad(tarea: TareaIA) {
    if (!proveedor.soporta(tarea)) throw capacidadNoDisponible();
  }

  return {
    estado(usuarioId) {
      const tareas: TareaIA[] = ['asistente', 'redaccion', 'resumen', 'imagen'];
      const modelos = {} as Record<TareaIA, string | null>;
      const capacidades = {} as Record<TareaIA, boolean>;
      for (const tarea of tareas) {
        modelos[tarea] = proveedor.modeloDe(tarea);
        capacidades[tarea] = proveedor.soporta(tarea);
      }
      return {
        configurado: proveedor.configurado,
        proveedor: proveedor.nombre,
        modelos,
        capacidades,
        cuota: limites.estado(usuarioId),
      };
    },

    async generarTexto(input) {
      exigirSolicitud(input.mensajes);
      exigirCapacidad(input.tarea);
      // La cuota se descuenta antes de llamar: un intento que falla igual
      // consume recursos del proveedor y no debe quedar sin contabilizar.
      limites.consumir(input.usuarioId);

      const inicio = Date.now();
      const resultado = await proveedor.generarTexto({
        tarea: input.tarea,
        mensajes: input.mensajes,
        temperatura: input.temperatura,
        maxTokensSalida: input.maxTokensSalida,
      });

      return {
        texto: resultado.valor,
        modelo: resultado.modelo,
        uso: resultado.uso,
        duracionMs: Date.now() - inicio,
      };
    },

    async generarEstructurado<T>(input: SolicitudEstructuradaIA<T>) {
      exigirSolicitud(input.mensajes);
      exigirCapacidad(input.tarea);
      if (input.imagen) exigirCapacidad('imagen');
      limites.consumir(input.usuarioId);

      const inicio = Date.now();
      const resultado = await proveedor.generarEstructurado({
        tarea: input.tarea,
        mensajes: input.mensajes,
        nombreEsquema: input.nombreEsquema,
        esquemaJson: input.esquemaJson,
        imagen: input.imagen,
        temperatura: input.temperatura,
        maxTokensSalida: input.maxTokensSalida,
      });

      const validado = input.validador.safeParse(resultado.valor);
      if (!validado.success) {
        throw new AppError(
          502,
          'IA_RESPUESTA_INVALIDA',
          'La respuesta de la IA no tiene el formato esperado.',
        );
      }

      return {
        valor: validado.data,
        modelo: resultado.modelo,
        uso: resultado.uso,
        duracionMs: Date.now() - inicio,
      };
    },
  };
}
