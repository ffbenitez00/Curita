/**
 * Utilidades de fecha y hora del dominio. El sistema opera en GMT-3
 * (America/Argentina/Buenos_Aires), que no aplica horario de verano: el offset
 * es constante y no hace falta una libreria de zonas horarias.
 */

/** Diferencia entre la hora local (GMT-3) y UTC, en minutos. */
export const OFFSET_UTC_MINUTOS = -180;

const MINUTOS_POR_DIA = 24 * 60;

function partesFecha(fecha: string): [number, number, number] {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return [anio, mes, dia];
}

/** Minutos transcurridos desde las 00:00 de una hora "HH:MM" o "HH:MM:SS". */
export function minutosDeHora(hora: string): number {
  const [hh, mm] = hora.slice(0, 5).split(':').map(Number);
  return hh * 60 + mm;
}

/** Hora "HH:MM" a partir de minutos desde las 00:00. */
export function horaDeMinutos(minutos: number): string {
  const normalizados =
    ((minutos % MINUTOS_POR_DIA) + MINUTOS_POR_DIA) % MINUTOS_POR_DIA;
  const hh = Math.floor(normalizados / 60);
  const mm = normalizados % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Instante UTC que corresponde a una fecha (AAAA-MM-DD) y una hora (HH:MM)
 * locales en GMT-3.
 */
export function instanteGmt3(fecha: string, hora: string): Date {
  const [anio, mes, dia] = partesFecha(fecha);
  const minutos = minutosDeHora(hora);
  const utc = Date.UTC(anio, mes - 1, dia, 0, 0) + minutos * 60_000;
  // Local = UTC + offset  =>  UTC = local - offset.
  return new Date(utc - OFFSET_UTC_MINUTOS * 60_000);
}

/** Fecha de hoy (AAAA-MM-DD) en GMT-3, independiente de la zona del server. */
export function hoyGmt3(ahora: Date = new Date()): string {
  return new Date(ahora.getTime() - OFFSET_UTC_MINUTOS * 60_000)
    .toISOString()
    .slice(0, 10);
}

/** true si el instante fecha+hora (GMT-3) ya paso respecto de `ahora`. */
export function esPasado(
  fecha: string,
  hora: string,
  ahora: Date = new Date(),
): boolean {
  return instanteGmt3(fecha, hora).getTime() <= ahora.getTime();
}

/**
 * true si `ahora` quedo fuera de la ventana de tolerancia para recepcionar un
 * turno. La ventana arranca en el horario del turno (GMT-3) y dura
 * `minutosTolerancia`; llegar antes nunca es un problema. Un valor negativo se
 * trata como 0.
 */
export function superaTolerancia(
  fecha: string,
  hora: string,
  minutosTolerancia: number,
  ahora: Date = new Date(),
): boolean {
  const inicio = instanteGmt3(fecha, hora).getTime();
  const tolerancia = Math.max(0, minutosTolerancia) * 60_000;
  return ahora.getTime() > inicio + tolerancia;
}

export type Franja = {
  horaInicio: string;
  horaFin: string;
};

/**
 * Divide una franja horaria en `cantidad` turnos consecutivos de igual
 * duracion. Devuelve null si la franja es invalida o no es divisible: el
 * servicio lo traduce a un error de negocio.
 */
export function calcularFranjas(
  franja: Franja,
  cantidad: number,
): Franja[] | null {
  const inicio = minutosDeHora(franja.horaInicio);
  const fin = minutosDeHora(franja.horaFin);
  const total = fin - inicio;

  if (!Number.isInteger(cantidad) || cantidad < 1 || total <= 0) {
    return null;
  }
  if (total % cantidad !== 0) {
    return null;
  }

  const duracion = total / cantidad;
  return Array.from({ length: cantidad }, (_, indice) => {
    const desde = inicio + indice * duracion;
    return {
      horaInicio: horaDeMinutos(desde),
      horaFin: horaDeMinutos(desde + duracion),
    };
  });
}

/**
 * Enumera las fechas (AAAA-MM-DD) entre `desde` y `hasta` que caen en alguno
 * de los dias de la semana indicados. `diasSemana` usa la convencion ISO:
 * 1 = lunes ... 7 = domingo.
 */
export function enumerarFechas(
  desde: string,
  hasta: string,
  diasSemana: number[],
): string[] {
  const [anioDesde, mesDesde, diaDesde] = partesFecha(desde);
  const [anioHasta, mesHasta, diaHasta] = partesFecha(hasta);

  const inicio = Date.UTC(anioDesde, mesDesde - 1, diaDesde);
  const fin = Date.UTC(anioHasta, mesHasta - 1, diaHasta);
  const buscados = new Set(diasSemana);
  const fechas: string[] = [];

  for (let instante = inicio; instante <= fin; instante += 86_400_000) {
    const fecha = new Date(instante);
    const diaJs = fecha.getUTCDay();
    const diaIso = diaJs === 0 ? 7 : diaJs;
    if (buscados.has(diaIso)) {
      fechas.push(fecha.toISOString().slice(0, 10));
    }
  }

  return fechas;
}
