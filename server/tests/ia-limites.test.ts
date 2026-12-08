import { describe, expect, it } from 'vitest';

import { AppError } from '../src/lib/http-error.js';
import { createPoliticaLimites } from '../src/modules/ia/politicas/limites.js';

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

function capturar(fn: () => void): AppError | null {
  try {
    fn();
    return null;
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
}

describe('createPoliticaLimites', () => {
  it('permite hasta el limite por hora y despues corta', () => {
    const ahora = 0;
    const limites = createPoliticaLimites(
      { porHora: 2, porDia: 10 },
      () => ahora,
    );

    limites.consumir('u1');
    limites.consumir('u1');
    const error = capturar(() => limites.consumir('u1'));

    expect(error?.status).toBe(429);
    expect(error?.code).toBe('IA_CUOTA_EXCEDIDA');
  });

  it('libera la ventana de la hora al pasar el tiempo', () => {
    let ahora = 0;
    const limites = createPoliticaLimites(
      { porHora: 1, porDia: 10 },
      () => ahora,
    );

    limites.consumir('u1');
    ahora = HORA;
    const error = capturar(() => limites.consumir('u1'));

    expect(error).toBeNull();
  });

  it('resetea las dos ventanas al pasar un dia', () => {
    let ahora = 0;
    const limites = createPoliticaLimites(
      { porHora: 1, porDia: 1 },
      () => ahora,
    );

    limites.consumir('u1');
    ahora = DIA;
    const error = capturar(() => limites.consumir('u1'));

    expect(error).toBeNull();
  });

  it('cuenta por usuario, no de forma global', () => {
    const ahora = 0;
    const limites = createPoliticaLimites(
      { porHora: 1, porDia: 10 },
      () => ahora,
    );

    limites.consumir('u1');
    const error = capturar(() => limites.consumir('u2'));

    expect(error).toBeNull();
  });

  it('informa cuanta cuota le queda a cada usuario', () => {
    const ahora = 0;
    const limites = createPoliticaLimites(
      { porHora: 3, porDia: 10 },
      () => ahora,
    );

    limites.consumir('u1');

    expect(limites.estado('u1')).toEqual({
      restantesHora: 2,
      restantesDia: 9,
    });
    expect(limites.estado('u2')).toEqual({
      restantesHora: 3,
      restantesDia: 10,
    });
  });
});
