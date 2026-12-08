import { ChevronDown } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

type Props = {
  titulo: string;
  descripcion: string;
  icono: LucideIcon;
  children: ReactNode;
  /** Clases extra para variantes de la vista previa. */
  className?: string;
  /** Permite contraer la sección; la impresión siempre la muestra completa. */
  colapsable?: boolean;
  /** Estado inicial cuando es colapsable. */
  abiertoInicial?: boolean;
};

/** Caja común de las secciones del historial clínico. */
export function HistorialBox({
  titulo,
  descripcion,
  icono: Icono,
  children,
  className,
  colapsable = false,
  abiertoInicial = true,
}: Props) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  const idContenido = useId();

  const encabezado = (
    <>
      <Icono
        className="text-primary mt-0.5 size-5 shrink-0"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 text-left">
        <h2 className="text-base font-semibold">{titulo}</h2>
        <p className="text-sm text-primary-dark/60">{descripcion}</p>
      </div>
      {colapsable ? (
        <ChevronDown
          className={`mt-0.5 size-5 shrink-0 text-primary-dark/50 transition-transform ${
            abierto ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      ) : null}
    </>
  );

  return (
    <section
      className={`break-inside-avoid rounded-xl border border-border bg-pure-white p-4 shadow-sm sm:p-6 print:rounded-none print:border-gray-300 print:shadow-none ${
        className ?? ''
      }`}
    >
      {colapsable ? (
        <header>
          <button
            type="button"
            onClick={() => setAbierto((valor) => !valor)}
            aria-expanded={abierto}
            aria-controls={idContenido}
            className="flex w-full items-start gap-2 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
          >
            {encabezado}
          </button>
        </header>
      ) : (
        <header className="mb-4 flex items-start gap-2">{encabezado}</header>
      )}

      <div
        id={idContenido}
        className={`${colapsable ? 'mt-4' : ''} ${
          colapsable && !abierto ? 'hidden print:block' : ''
        }`}
      >
        {children}
      </div>
    </section>
  );
}
