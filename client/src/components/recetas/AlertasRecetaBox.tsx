import { AlertTriangle, ShieldCheck } from 'lucide-react';

import type { AlertasReceta } from '@/types/receta';

type Props = {
  alertas: AlertasReceta | null;
  isLoading?: boolean;
  /** La consulta de alertas falló: no se puede afirmar que el fármaco sea seguro. */
  isError?: boolean;
  /** Sin fármaco elegido todavía no hay nada que advertir. */
  tieneFarmaco: boolean;
};

/** Panel visual de contraindicaciones e interacciones de una prescripción. */
export function AlertasRecetaBox({
  alertas,
  isLoading = false,
  isError = false,
  tieneFarmaco,
}: Props) {
  if (!tieneFarmaco) {
    return (
      <p className="rounded-lg border border-border bg-pale-grey/40 p-3 text-sm text-primary-dark/60">
        Elegí un fármaco para revisar las alertas de seguridad del paciente.
      </p>
    );
  }

  if (isLoading) {
    return (
      <p
        role="status"
        className="rounded-lg border border-border bg-pure-white p-3 text-sm text-primary-dark/60"
      >
        Revisando condiciones y recetas vigentes…
      </p>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
      >
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">No se pudieron verificar las alertas</p>
          <p className="text-amber-800">
            Revisá el historial del paciente antes de emitir la receta.
          </p>
        </div>
      </div>
    );
  }

  const condiciones = alertas?.condiciones ?? [];
  const recetas = alertas?.recetas ?? [];
  const hayAlertas = condiciones.length > 0 || recetas.length > 0;

  if (!hayAlertas) {
    return (
      <div
        role="status"
        className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
      >
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">Sin alertas para este fármaco</p>
          <p className="text-emerald-700">
            No se encontraron contraindicaciones con condiciones vigentes ni
            interacciones con recetas activas del paciente.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
    >
      <div className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="size-4" aria-hidden="true" />
        Alertas de seguridad
      </div>

      {condiciones.length > 0 ? (
        <div>
          <p className="font-medium">Contraindicado por condición vigente</p>
          <ul className="list-disc pl-5">
            {condiciones.map((condicion) => (
              <li key={condicion.id}>{condicion.nombre}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {recetas.length > 0 ? (
        <div>
          <p className="font-medium">Interacción con receta vigente</p>
          <ul className="list-disc pl-5">
            {recetas.map((receta) => (
              <li key={receta.id}>
                {receta.farmacoNombre}
                {receta.dosis ? ` · ${receta.dosis}` : ''}
                {receta.fechaVencimiento
                  ? ` · vence ${receta.fechaVencimiento}`
                  : ''}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="text-xs text-amber-800">
        Revisá la prescripción antes de emitirla. La decisión clínica final
        queda en el profesional.
      </p>
    </div>
  );
}
