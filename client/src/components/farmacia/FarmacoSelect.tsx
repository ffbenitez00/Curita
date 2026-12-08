import { Button } from '@heroui/react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';

import { etiquetaFarmaco } from '@/components/farmacia/etiquetaFarmaco';
import { SearchField } from '@/components/ui/SearchField';
import type { FarmacoListado } from '@/types/farmaco';

type Props = {
  farmacos: FarmacoListado[];
  value: string;
  onChange: (valor: string) => void;
  busqueda: string;
  onBusqueda: (valor: string) => void;
  pagina: number;
  totalPaginas: number;
  onPagina: (pagina: number) => void;
  isLoading?: boolean;
  placeholder?: string;
  isDisabled?: boolean;
  errorMessage?: string;
  /** Etiqueta visible del campo. */
  label?: string;
};

/**
 * Selector paginado de fármacos. Muestra opciones incluso con búsqueda vacía
 * (paginadas, mínimo 5 por página desde el hook).
 */
export function FarmacoSelect({
  farmacos,
  value,
  onChange,
  busqueda,
  onBusqueda,
  pagina,
  totalPaginas,
  onPagina,
  isLoading = false,
  placeholder = 'Seleccioná un fármaco',
  isDisabled,
  errorMessage,
  label = 'Fármaco',
}: Props) {
  const seleccionado = farmacos.find((f) => f.id === value);

  return (
    <div className="space-y-2">
      <SearchField
        value={busqueda}
        onChange={(valor) => {
          onBusqueda(valor);
          onPagina(1);
        }}
        placeholder="Buscar fármacos…"
        isLoading={isLoading && farmacos.length === 0}
      />

      <div className="space-y-1">
        <p className="text-xs font-medium text-primary-dark/70">{label}</p>
        <div
          className={`rounded-lg border bg-pure-white ${
            errorMessage ? 'border-red-400' : 'border-border'
          }`}
          aria-busy={isLoading}
          aria-invalid={errorMessage ? true : undefined}
        >
          {isLoading ? (
            <p className="px-3 py-3 text-sm text-primary-dark/60">
              Cargando fármacos…
            </p>
          ) : farmacos.length === 0 ? (
            <p className="px-3 py-3 text-sm text-primary-dark/60">
              {busqueda.trim()
                ? 'No hay fármacos para esa búsqueda.'
                : 'No hay fármacos disponibles.'}
            </p>
          ) : (
            <ul className="max-h-56 divide-y divide-border overflow-y-auto">
              {farmacos.map((farmaco) => {
                const activo = farmaco.id === value;
                return (
                  <li key={farmaco.id}>
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => onChange(farmaco.id)}
                      className={`flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors ${
                        activo
                          ? 'bg-primary/15 text-primary-dark ring-2 ring-primary-dark/20 ring-inset'
                          : 'hover:bg-primary/5 text-primary-dark/90'
                      } disabled:opacity-50`}
                      aria-pressed={activo}
                    >
                      <span className="min-w-0 flex-1">
                        {etiquetaFarmaco(farmaco)}
                      </span>
                      {activo ? (
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-primary-dark"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {totalPaginas > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-2 py-1.5">
              <Button
                size="sm"
                variant="ghost"
                isDisabled={isDisabled || pagina <= 1}
                onPress={() => onPagina(pagina - 1)}
                aria-label="Página anterior de fármacos"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
              <span className="text-xs text-primary-dark/60">
                Página {pagina} de {totalPaginas}
              </span>
              <Button
                size="sm"
                variant="ghost"
                isDisabled={isDisabled || pagina >= totalPaginas}
                onPress={() => onPagina(pagina + 1)}
                aria-label="Página siguiente de fármacos"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ) : null}
        </div>

        {value && !seleccionado && !isLoading ? (
          <p className="text-xs text-primary-dark/60">
            Fármaco seleccionado fuera de esta página.
          </p>
        ) : null}
        {!value ? (
          <p className="text-xs text-primary-dark/50">{placeholder}</p>
        ) : null}
        {errorMessage ? (
          <p role="alert" className="text-xs text-red-600">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </div>
  );
}
