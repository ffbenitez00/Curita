import { Button, Spinner } from '@heroui/react';
import { Sparkles, Trash2 } from 'lucide-react';

import type { CategoriaResumenIA } from '@/types/ia';

type Props = {
  categorias: CategoriaResumenIA[] | null;
  error: string | null;
  /** El modelo no está disponible: el historial completo sigue visible. */
  sinModelo?: boolean;
  isLoading: boolean;
  onGenerar: () => void;
  onDescartar: () => void;
};

/**
 * Bloque de lectura sobre el historial clínico. Es presentacional: no pide
 * datos ni guarda nada. El resumen es una ayuda y nunca reemplaza el
 * historial ni agrega diagnósticos.
 */
export function ResumenClinicoIA({
  categorias,
  error,
  sinModelo = false,
  isLoading,
  onGenerar,
  onDescartar,
}: Props) {
  return (
    <section
      aria-label="Resumen clínico con IA"
      className="space-y-3 rounded-xl border border-primary-dark/15 bg-primary-dark/5 p-4 print:hidden"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Sparkles
            className="mt-0.5 size-5 shrink-0 text-primary-dark"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold">Resumen clínico con IA</h2>
            <p className="text-xs text-primary-dark/60">
              Se arma solo con los datos registrados en el historial. No lo
              reemplaza ni agrega diagnósticos.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onPress={onGenerar}
          isDisabled={isLoading}
        >
          <Sparkles className="size-4" aria-hidden="true" />
          {isLoading
            ? 'Generando…'
            : categorias
              ? 'Regenerar resumen'
              : 'Generar resumen'}
        </Button>
      </div>

      {isLoading ? (
        <div
          role="status"
          className="flex items-center gap-2 text-sm text-primary-dark/70"
        >
          <Spinner />
          Generando un resumen a partir del historial…
        </div>
      ) : null}

      {sinModelo ? (
        <p className="text-sm text-amber-700">
          La IA no está disponible en este momento. Podés seguir revisando el
          historial completo que aparece abajo.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      {categorias ? (
        <div aria-live="polite" className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {categorias.map((categoria) => (
              <article
                key={categoria.titulo}
                className="rounded-lg border border-border bg-pure-white p-3"
              >
                <h3 className="text-sm font-semibold">{categoria.titulo}</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-primary-dark/80">
                  {categoria.items.map((item, indice) => (
                    <li key={`${categoria.titulo}-${indice}`}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onPress={onDescartar}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Descartar resumen
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
