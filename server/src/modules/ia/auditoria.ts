import type { AuditoriaDescriptor } from '../../middleware/auditoria.js';
import type { TareaIA } from './proveedor.js';

/**
 * Descriptor de auditoria del Hub.
 *
 * Registra **que** paso (tarea, modelo, consumo, duracion, resultado) y nunca
 * **que dijo** el paciente, el medico o el modelo. Las claves elegidas no
 * matchean `CLAVE_SENSIBLE`, a proposito: si se llamaran `tokensEntrada` la
 * redaccion de auditoria las borraria y se perderia el control de coste.
 */

export type EventoIA = {
  tarea: TareaIA;
  accion: 'consultar' | 'generar';
  exito: boolean;
  duracionMs: number;
  modelo?: string | null;
  consumoEntrada?: number;
  consumoSalida?: number;
  idEntidad?: string | null;
};

const DESCRIPCIONES: Record<TareaIA, string> = {
  asistente: 'Consultó al asistente de IA.',
  redaccion: 'Solicitó una propuesta de redacción con IA.',
  resumen: 'Generó un resumen clínico con IA.',
  imagen: 'Procesó una imagen de lote con IA.',
};

export function descriptorIA(evento: EventoIA): AuditoriaDescriptor {
  return {
    modulo: 'ia',
    accion: evento.accion,
    entidad: 'ia',
    idEntidad: evento.idEntidad ?? null,
    descripcion: evento.exito
      ? DESCRIPCIONES[evento.tarea]
      : `Falló: ${DESCRIPCIONES[evento.tarea]}`,
    datos: {
      tarea: evento.tarea,
      exito: evento.exito,
      duracionMs: evento.duracionMs,
      modelo: evento.modelo ?? null,
      consumoEntrada: evento.consumoEntrada ?? null,
      consumoSalida: evento.consumoSalida ?? null,
    },
  };
}
