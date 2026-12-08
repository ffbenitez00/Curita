import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState } from 'react';

import { CalendarioMes } from '@/components/turnos/CalendarioMes';
import { hoyGmt3 } from '@/lib/turnos';

function CalendarioDemo({
  conDisponibilidad = false,
}: {
  conDisponibilidad?: boolean;
}) {
  const hoy = hoyGmt3();
  const [anio, setAnio] = useState(Number(hoy.slice(0, 4)));
  const [mes, setMes] = useState(Number(hoy.slice(5, 7)));
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string | null>(
    null,
  );

  const turnosPorDia = useMemo(() => {
    const porDia = new Map<string, number>();
    const anioActual = Number(hoy.slice(0, 4));
    const mesActual = Number(hoy.slice(5, 7));
    if (!conDisponibilidad || anio !== anioActual || mes !== mesActual) {
      return porDia;
    }

    const prefijo = `${anio}-${String(mes).padStart(2, '0')}`;
    const diaHoy = Number(hoy.slice(8));
    const diasEnMes = new Date(anio, mes, 0).getDate();
    const cantidades = [3, 1, 8];
    [1, 2, 3].forEach((offset, indice) => {
      const dia = diaHoy + offset;
      if (dia > diasEnMes) return;
      porDia.set(
        `${prefijo}-${String(dia).padStart(2, '0')}`,
        cantidades[indice] ?? 1,
      );
    });
    return porDia;
  }, [anio, mes, hoy, conDisponibilidad]);

  return (
    <CalendarioMes
      anio={anio}
      mes={mes}
      hoy={hoy}
      fechaSeleccionada={fechaSeleccionada}
      turnosPorDia={turnosPorDia}
      onCambiarMes={(nuevoAnio, nuevoMes) => {
        setAnio(nuevoAnio);
        setMes(nuevoMes);
        setFechaSeleccionada(null);
      }}
      onSeleccionarDia={setFechaSeleccionada}
    />
  );
}

const meta = {
  title: 'Turnos/CalendarioMes',
  component: CalendarioMes,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  render: () => <CalendarioDemo />,
} satisfies Meta<typeof CalendarioMes>;

export default meta;
type Story = StoryObj<typeof CalendarioMes>;

/** Mes actual sin disponibilidad marcada. */
export const Default: Story = {};

/** Mes actual con dias que tienen turnos disponibles. */
export const ConDisponibilidad: Story = {
  render: () => <CalendarioDemo conDisponibilidad />,
};
