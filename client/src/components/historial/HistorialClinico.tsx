import { Button } from '@heroui/react';
import { ArrowLeft, Printer } from 'lucide-react';

import { DatosPersonalesBox } from '@/components/historial/DatosPersonalesBox';
import { EstudiosCondicionesBox } from '@/components/historial/EstudiosCondicionesBox';
import { RecetasRetirosBox } from '@/components/historial/RecetasRetirosBox';
import { TurnosVisitasBox } from '@/components/historial/TurnosVisitasBox';
import { METADATOS_SECCIONES } from '@/components/historial/secciones';
import { BloquesReordenables } from '@/components/ui/BloquesReordenables';
import { calcularEdad } from '@/lib/formatos';
import type { AlcanceHistorial, HistorialPaciente } from '@/types/historial';

type Props = {
  historial: HistorialPaciente;
  alcance: AlcanceHistorial;
  onAlcanceChange?: (alcance: AlcanceHistorial) => void;
  puedeCambiarAlcance?: boolean;
  onImprimir?: () => void;
  onVolver?: () => void;
  /** Título de la página; el paciente usa “Mi historial clínico”. */
  titulo?: string;
  volverLabel?: string;
  /** Clave de `localStorage` para recordar el orden de las secciones. */
  bloquesStorageKey?: string;
};

function SelectorAlcance({
  alcance,
  onAlcanceChange,
}: {
  alcance: AlcanceHistorial;
  onAlcanceChange: (alcance: AlcanceHistorial) => void;
}) {
  return (
    <div
      className="inline-flex rounded-lg border border-border bg-pure-white p-1"
      role="group"
      aria-label="Alcance del historial"
    >
      {(
        [
          ['clinico', 'Vista clínica'],
          ['completo', 'Vista completa'],
        ] as const
      ).map(([valor, etiqueta]) => (
        <button
          key={valor}
          type="button"
          aria-pressed={alcance === valor}
          onClick={() => onAlcanceChange(valor)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            alcance === valor
              ? 'bg-primary-dark text-pure-white'
              : 'text-primary-dark/70 hover:bg-pale-grey'
          }`}
        >
          {etiqueta}
        </button>
      ))}
    </div>
  );
}

/**
 * Composición presentacional del historial clínico. La pantalla de Atención de
 * Visita puede reutilizarla tal cual: solo recibe datos y callbacks.
 */
export function HistorialClinico({
  historial,
  alcance,
  onAlcanceChange,
  puedeCambiarAlcance = false,
  onImprimir,
  onVolver,
  titulo = 'Historial clínico',
  volverLabel = 'Volver a pacientes',
  bloquesStorageKey = 'curita.historial.bloques',
}: Props) {
  const { paciente } = historial;
  const edad = calcularEdad(paciente.fechaNacimiento);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div className="space-y-2">
          {onVolver ? (
            <Button variant="ghost" size="sm" onPress={onVolver}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              {volverLabel}
            </Button>
          ) : null}
          <div>
            <h1 className="text-2xl font-semibold">{titulo}</h1>
            <p className="text-sm text-primary-dark/60">
              {paciente.apellido}, {paciente.nombre} · DNI{' '}
              {paciente.numeroDocumento.toLocaleString('es-AR')}
              {edad !== null ? ` · ${edad} años` : ''}
              {paciente.obraSocial ? ` · ${paciente.obraSocial}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {puedeCambiarAlcance && onAlcanceChange ? (
            <SelectorAlcance
              alcance={alcance}
              onAlcanceChange={onAlcanceChange}
            />
          ) : null}
          {onImprimir ? (
            <Button variant="primary" onPress={onImprimir}>
              <Printer className="size-4" aria-hidden="true" />
              Imprimir / PDF
            </Button>
          ) : null}
        </div>
      </header>

      <div className="space-y-4">
        <DatosPersonalesBox paciente={paciente} />
        <BloquesReordenables
          storageKey={bloquesStorageKey}
          ordenInicial={['turnos', 'estudios', 'recetas']}
          bloques={[
            {
              id: 'turnos',
              etiqueta: METADATOS_SECCIONES.turnos.titulo,
              contenido: <TurnosVisitasBox turnos={historial.turnos} />,
            },
            {
              id: 'estudios',
              etiqueta: METADATOS_SECCIONES.estudios.titulo,
              contenido: (
                <EstudiosCondicionesBox
                  condiciones={historial.condiciones}
                  estudios={historial.estudios}
                />
              ),
            },
            {
              id: 'recetas',
              etiqueta: METADATOS_SECCIONES.recetas.titulo,
              contenido: <RecetasRetirosBox recetas={historial.recetas} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
