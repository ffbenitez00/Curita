import { ChevronDown, ChevronRight } from 'lucide-react';

type Props = {
  abierto: boolean;
  etiqueta: string;
  onToggle: () => void;
};

/** Control de despliegue de una fila agrupada, delante de la columna Acciones. */
export function ExpandRowButton({ abierto, etiqueta, onToggle }: Props) {
  return (
    <button
      type="button"
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-pure-white text-primary-dark shadow-sm transition hover:border-primary-dark/30 hover:bg-primary-lighter"
      aria-label={`${abierto ? 'Ocultar' : 'Ver'} ${etiqueta}`}
      aria-expanded={abierto}
      onPointerDown={(evento) => evento.stopPropagation()}
      onClick={(evento) => {
        evento.stopPropagation();
        onToggle();
      }}
    >
      {abierto ? (
        <ChevronDown className="size-4" aria-hidden="true" />
      ) : (
        <ChevronRight className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
