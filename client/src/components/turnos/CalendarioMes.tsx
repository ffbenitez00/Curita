import { Button } from '@heroui/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Select } from '@/components/ui/Select';
import {
  ETIQUETAS_DIA_SEMANA,
  NOMBRES_MES,
  diasDelMes,
  formatearFechaLarga,
} from '@/lib/turnos';

const ANIOS_FUTUROS = 2;

type Props = {
  /** Año visible del calendario. */
  anio: number;
  /** Mes visible, de 1 a 12. */
  mes: number;
  /** Hoy en `AAAA-MM-DD` (GMT-3). Los dias anteriores quedan deshabilitados. */
  hoy: string;
  /** Dia elegido, o `null` si todavia no se abrio el detalle. */
  fechaSeleccionada: string | null;
  /** Cantidad de turnos disponibles por dia, para el punto indicador. */
  turnosPorDia: ReadonlyMap<string, number>;
  onCambiarMes: (anio: number, mes: number) => void;
  onSeleccionarDia: (fecha: string) => void;
};

/**
 * Calendario mensual del portal del paciente. Muestra todos los dias del mes,
 * deshabilita los pasados y permite navegar solo hacia meses actuales o
 * futuros. El dia se elige con un clic; el detalle lo abre quien lo consume.
 */
export function CalendarioMes({
  anio,
  mes,
  hoy,
  fechaSeleccionada,
  turnosPorDia,
  onCambiarMes,
  onSeleccionarDia,
}: Props) {
  const anioActual = Number(hoy.slice(0, 4));
  const mesActual = Number(hoy.slice(5, 7));
  const maxAnio = anioActual + ANIOS_FUTUROS;

  const opcionesMes = NOMBRES_MES.map((nombre, indice) => ({
    value: String(indice + 1),
    label: nombre,
  })).filter(
    (opcion) => anio > anioActual || Number(opcion.value) >= mesActual,
  );

  const opcionesAnio = Array.from(
    { length: maxAnio - anioActual + 1 },
    (_, indice) => {
      const valor = String(anioActual + indice);
      return { value: valor, label: valor };
    },
  );

  const primerDia = new Date(anio, mes - 1, 1);
  // La grilla arranca el lunes: `getDay()` devuelve 0 para domingo.
  const desplazamiento = (primerDia.getDay() + 6) % 7;
  const celdas: (string | null)[] = [
    ...Array.from({ length: desplazamiento }, () => null),
    ...diasDelMes(anio, mes),
  ];

  const puedeRetroceder = anio > anioActual || mes > mesActual;
  const puedeAvanzar = anio < maxAnio || mes < 12;

  function moverMes(delta: number) {
    const indice = anio * 12 + (mes - 1) + delta;
    const nuevoAnio = Math.floor(indice / 12);
    const nuevoMes = (indice % 12) + 1;
    if (nuevoAnio < anioActual || nuevoAnio > maxAnio) return;
    if (nuevoAnio === anioActual && nuevoMes < mesActual) return;
    onCambiarMes(nuevoAnio, nuevoMes);
  }

  function cambiarMes(valor: string) {
    const nuevoMes = Number(valor);
    if (!Number.isInteger(nuevoMes) || nuevoMes < 1 || nuevoMes > 12) return;
    if (anio === anioActual && nuevoMes < mesActual) return;
    onCambiarMes(anio, nuevoMes);
  }

  function cambiarAnio(valor: string) {
    const nuevoAnio = Number(valor);
    if (
      !Number.isInteger(nuevoAnio) ||
      nuevoAnio < anioActual ||
      nuevoAnio > maxAnio
    ) {
      return;
    }
    const mesMinimo = nuevoAnio === anioActual ? mesActual : 1;
    onCambiarMes(nuevoAnio, Math.max(mes, mesMinimo));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button
            isIconOnly
            variant="ghost"
            size="sm"
            aria-label="Mes anterior"
            isDisabled={!puedeRetroceder}
            onPress={() => moverMes(-1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <p className="min-w-40 text-center text-lg font-semibold xl:min-w-32">
            {NOMBRES_MES[mes - 1]} {anio}
          </p>
          <Button
            isIconOnly
            variant="ghost"
            size="sm"
            aria-label="Mes siguiente"
            isDisabled={!puedeAvanzar}
            onPress={() => moverMes(1)}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <Select
            name="mes-calendario"
            label="Mes"
            value={String(mes)}
            onChange={cambiarMes}
            options={opcionesMes}
            className="w-36 xl:w-28"
          />
          <Select
            name="anio-calendario"
            label="Año"
            value={String(anio)}
            onChange={cambiarAnio}
            options={opcionesAnio}
            className="w-28 xl:w-20"
          />
        </div>
      </div>

      <div className="space-y-1">
        <div className="grid grid-cols-7 gap-1">
          {ETIQUETAS_DIA_SEMANA.map((dia) => (
            <span
              key={dia.value}
              className="pb-1 text-center text-xs font-medium text-primary-dark/60"
              aria-hidden="true"
            >
              {dia.label}
            </span>
          ))}
        </div>

        <div
          className="grid grid-cols-7 gap-1"
          role="group"
          aria-label={`Calendario de ${NOMBRES_MES[mes - 1]} de ${anio}`}
        >
          {celdas.map((fecha, indice) => {
            if (!fecha) {
              return <div key={`vacio-${indice}`} aria-hidden="true" />;
            }

            const pasado = fecha < hoy;
            const esHoy = fecha === hoy;
            const seleccionado = fecha === fechaSeleccionada;
            // La consulta del mes incluye los dias ya pasados; no se marcan para
            // no sugerir que se pueden reservar.
            const cantidad = pasado ? 0 : (turnosPorDia.get(fecha) ?? 0);
            const etiqueta = `${formatearFechaLarga(fecha)}${
              cantidad > 0
                ? `, ${cantidad} turno${cantidad === 1 ? '' : 's'} disponible${
                    cantidad === 1 ? '' : 's'
                  }`
                : ''
            }`;

            const clases = [
              'relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark',
              seleccionado
                ? 'bg-primary-dark text-pure-white shadow-sm'
                : pasado
                  ? 'cursor-not-allowed text-primary-dark/25'
                  : cantidad > 0
                    ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300 hover:bg-emerald-100'
                    : 'text-primary-dark hover:bg-primary-lighter',
              esHoy && !seleccionado ? 'ring-1 ring-primary-dark/30' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={fecha}
                type="button"
                aria-label={etiqueta}
                aria-pressed={seleccionado}
                disabled={pasado}
                className={clases}
                onClick={() => onSeleccionarDia(fecha)}
              >
                <span>{Number(fecha.slice(8))}</span>
                {cantidad > 0 ? (
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 rounded-full px-1.5 text-[10px] leading-4 font-semibold ${
                      seleccionado
                        ? 'bg-pure-white/20 text-pure-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {cantidad}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
