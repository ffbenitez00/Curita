import { AppError } from '../../../lib/http-error.js';

/**
 * Cuota de uso de IA por usuario.
 *
 * Es una ventana fija de hora y de dia en memoria del proceso: alcanza para una
 * instancia y evita que un usuario consuma la cuota compartida del proveedor.
 * Con varias instancias habria que moverla a un almacen compartido; queda
 * documentado en el plan (etapa 8) como deuda conocida.
 */

export type LimitesIA = {
  porHora: number;
  porDia: number;
};

export type EstadoCuota = {
  restantesHora: number;
  restantesDia: number;
};

export interface PoliticaLimites {
  /** Consume una unidad o lanza 429 `IA_CUOTA_EXCEDIDA`. */
  consumir(usuarioId: string): void;
  estado(usuarioId: string): EstadoCuota;
}

type Consumo = {
  inicioHora: number;
  usadasHora: number;
  inicioDia: number;
  usadasDia: number;
};

const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;
/** Tope de entradas en memoria para que el mapa no crezca sin control. */
const MAX_USUARIOS = 5_000;

export function createPoliticaLimites(
  limites: LimitesIA,
  ahora: () => number = () => Date.now(),
): PoliticaLimites {
  const consumos = new Map<string, Consumo>();

  function normalizar(usuarioId: string, ts: number): Consumo {
    const previo = consumos.get(usuarioId);
    if (!previo) {
      return {
        inicioHora: ts,
        usadasHora: 0,
        inicioDia: ts,
        usadasDia: 0,
      };
    }
    let { inicioHora, usadasHora, inicioDia, usadasDia } = previo;
    if (ts - inicioHora >= HORA_MS) {
      inicioHora = ts;
      usadasHora = 0;
    }
    if (ts - inicioDia >= DIA_MS) {
      inicioDia = ts;
      usadasDia = 0;
    }
    return { inicioHora, usadasHora, inicioDia, usadasDia };
  }

  function purgar(ts: number) {
    for (const [clave, consumo] of consumos) {
      if (ts - consumo.inicioDia >= DIA_MS) consumos.delete(clave);
    }
    // Si sigue lleno, se descartan las entradas mas viejas: es una cuota, no un
    // registro contable, asi que perder el historico no cambia la decision.
    while (consumos.size > MAX_USUARIOS) {
      const primera = consumos.keys().next().value;
      if (primera === undefined) break;
      consumos.delete(primera);
    }
  }

  return {
    consumir(usuarioId) {
      const ts = ahora();
      const consumo = normalizar(usuarioId, ts);
      if (consumo.usadasHora >= limites.porHora) {
        throw new AppError(
          429,
          'IA_CUOTA_EXCEDIDA',
          'Alcanzaste el límite de consultas de IA por hora.',
        );
      }
      if (consumo.usadasDia >= limites.porDia) {
        throw new AppError(
          429,
          'IA_CUOTA_EXCEDIDA',
          'Alcanzaste el límite de consultas de IA por día.',
        );
      }
      consumo.usadasHora += 1;
      consumo.usadasDia += 1;
      consumos.set(usuarioId, consumo);
      if (consumos.size > MAX_USUARIOS) purgar(ts);
    },

    estado(usuarioId) {
      const consumo = normalizar(usuarioId, ahora());
      return {
        restantesHora: Math.max(0, limites.porHora - consumo.usadasHora),
        restantesDia: Math.max(0, limites.porDia - consumo.usadasDia),
      };
    },
  };
}
