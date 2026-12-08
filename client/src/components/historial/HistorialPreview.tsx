import { Button } from '@heroui/react';
import { ArrowLeft, Printer } from 'lucide-react';
import { useState } from 'react';

import { Logo } from '@/components/Logo';
import { DatosPersonalesBox } from '@/components/historial/DatosPersonalesBox';
import { EstudiosCondicionesBox } from '@/components/historial/EstudiosCondicionesBox';
import { RecetasRetirosBox } from '@/components/historial/RecetasRetirosBox';
import { TurnosVisitasBox } from '@/components/historial/TurnosVisitasBox';
import {
  METADATOS_SECCIONES,
  SECCIONES_HISTORIAL,
  type SeccionHistorial,
} from '@/components/historial/secciones';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import type { AlcanceHistorial, HistorialPaciente } from '@/types/historial';

type Props = {
  historial: HistorialPaciente;
  alcance: AlcanceHistorial;
  onVolver: () => void;
};

function estadoInicial(): Record<SeccionHistorial, boolean> {
  return {
    datos: true,
    turnos: true,
    estudios: true,
    recetas: true,
  };
}

export function HistorialPreview({ historial, alcance, onVolver }: Props) {
  const [incluidas, setIncluidas] = useState(estadoInicial);
  const [generado] = useState(() => new Date().toISOString());
  const { paciente } = historial;

  function alternar(seccion: SeccionHistorial) {
    setIncluidas((actual) => ({
      ...actual,
      [seccion]: !actual[seccion],
    }));
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" onPress={onVolver}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver al historial
        </Button>
        <Button variant="primary" onPress={() => window.print()}>
          <Printer className="size-4" aria-hidden="true" />
          Imprimir
        </Button>
      </div>

      <section className="rounded-xl border border-border bg-pure-white p-4 print:hidden">
        <h2 className="text-sm font-semibold">Secciones a imprimir</h2>
        <p className="mt-1 text-sm text-primary-dark/60">
          Las secciones desmarcadas no aparecen en la hoja.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {SECCIONES_HISTORIAL.map((seccion) => {
            const meta = METADATOS_SECCIONES[seccion];
            return (
              <label
                key={seccion}
                className="hover:bg-primary/5 flex cursor-pointer items-center gap-2 rounded-md border border-border p-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={incluidas[seccion]}
                  onChange={() => alternar(seccion)}
                  className="size-4 accent-primary-dark"
                />
                <meta.icono
                  className="text-primary size-4 shrink-0"
                  aria-hidden="true"
                />
                {meta.titulo}
              </label>
            );
          })}
        </div>
      </section>

      <article className="space-y-6 rounded-xl border border-border bg-pure-white p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <Logo className="items-start" withName />
            <h2 className="mt-3 text-xl font-semibold">Historial clínico</h2>
            <p className="text-sm text-primary-dark/60">
              {paciente.apellido}, {paciente.nombre} · DNI{' '}
              {paciente.numeroDocumento.toLocaleString('es-AR')}
            </p>
            <p className="text-sm text-primary-dark/60">
              Nacimiento {formatearFechaISO(paciente.fechaNacimiento)}
              {paciente.obraSocial ? ` · ${paciente.obraSocial}` : ''}
            </p>
          </div>
          <div className="text-right text-xs text-primary-dark/60">
            <p>Generado el {formatearFechaHora(generado)}</p>
            <p>{alcance === 'completo' ? 'Vista completa' : 'Vista clínica'}</p>
          </div>
        </header>

        <div className="space-y-4">
          {incluidas.datos ? <DatosPersonalesBox paciente={paciente} /> : null}
          {incluidas.turnos ? (
            <TurnosVisitasBox turnos={historial.turnos} />
          ) : null}
          {incluidas.estudios ? (
            <EstudiosCondicionesBox
              condiciones={historial.condiciones}
              estudios={historial.estudios}
            />
          ) : null}
          {incluidas.recetas ? (
            <RecetasRetirosBox recetas={historial.recetas} />
          ) : null}
        </div>
      </article>
    </div>
  );
}
