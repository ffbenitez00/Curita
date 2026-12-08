import { Button, Input, TextArea } from '@heroui/react';
import { Sparkles } from 'lucide-react';

import { FormField } from '@/components/ui/FormField';

type Props = {
  diagnostico: string;
  observacion: string;
  sinDiagnostico: boolean;
  sinObservaciones: boolean;
  onDiagnosticoChange: (valor: string) => void;
  onObservacionChange: (valor: string) => void;
  onSinDiagnosticoChange: (valor: boolean) => void;
  onSinObservacionesChange: (valor: boolean) => void;
  isDisabled?: boolean;
  errorMessage?: string;
  /** El botón solo aparece con la preferencia local activada. */
  redaccionHabilitada?: boolean;
  propuestaRedaccion?: string | null;
  errorRedaccion?: string | null;
  isRedactando?: boolean;
  onRedactar?: () => void;
  /** Aplica la propuesta al textarea solo tras un clic explícito. */
  onAplicarPropuesta?: (propuesta: string) => void;
  onDescartarPropuesta?: () => void;
};

/** Reporte clínico del cierre de la atención (diagnóstico y observaciones). */
export function AtencionReporte({
  diagnostico,
  observacion,
  sinDiagnostico,
  sinObservaciones,
  onDiagnosticoChange,
  onObservacionChange,
  onSinDiagnosticoChange,
  onSinObservacionesChange,
  isDisabled = false,
  errorMessage,
  redaccionHabilitada = false,
  propuestaRedaccion = null,
  errorRedaccion = null,
  isRedactando = false,
  onRedactar,
  onAplicarPropuesta,
  onDescartarPropuesta,
}: Props) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <FormField name="diagnostico" label="Diagnóstico">
          <Input
            value={diagnostico}
            onChange={(evento) => onDiagnosticoChange(evento.target.value)}
            placeholder="Diagnóstico de la consulta"
            maxLength={255}
            disabled={isDisabled || sinDiagnostico}
          />
        </FormField>
        <label className="flex items-center gap-2 text-sm text-primary-dark/70">
          <input
            type="checkbox"
            checked={sinDiagnostico}
            onChange={(evento) => onSinDiagnosticoChange(evento.target.checked)}
            disabled={isDisabled}
            className="size-4 accent-primary-dark"
          />
          Sin diagnóstico
        </label>
      </div>

      <div className="space-y-2">
        <FormField name="observacion" label="Observaciones">
          <TextArea
            value={observacion}
            onChange={(evento) => onObservacionChange(evento.target.value)}
            placeholder="Evolución, indicaciones y observaciones de la consulta"
            maxLength={2000}
            rows={5}
            disabled={isDisabled || sinObservaciones}
          />
        </FormField>
        <label className="flex items-center gap-2 text-sm text-primary-dark/70">
          <input
            type="checkbox"
            checked={sinObservaciones}
            onChange={(evento) =>
              onSinObservacionesChange(evento.target.checked)
            }
            disabled={isDisabled}
            className="size-4 accent-primary-dark"
          />
          Sin observaciones
        </label>

        {redaccionHabilitada ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onPress={onRedactar}
                isDisabled={
                  isDisabled ||
                  sinObservaciones ||
                  isRedactando ||
                  observacion.trim().length < 3
                }
              >
                <Sparkles className="size-4" aria-hidden="true" />
                {isRedactando ? 'Redactando…' : 'Mejorar redacción'}
              </Button>
              <span className="text-xs text-primary-dark/60">
                La propuesta se muestra aparte y no cambia el texto original.
              </span>
            </div>

            {propuestaRedaccion && !sinObservaciones ? (
              <div
                aria-live="polite"
                className="space-y-2 rounded-lg border border-primary-dark/20 bg-primary-dark/5 p-3"
              >
                <p className="text-xs font-semibold text-primary-dark">
                  Propuesta de IA
                </p>
                <p className="text-sm whitespace-pre-wrap text-primary-dark/80">
                  {propuestaRedaccion}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    isDisabled={isDisabled}
                    onPress={() => onAplicarPropuesta?.(propuestaRedaccion)}
                  >
                    Usar propuesta
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    isDisabled={isDisabled}
                    onPress={onDescartarPropuesta}
                  >
                    Descartar
                  </Button>
                </div>
              </div>
            ) : null}

            {errorRedaccion ? (
              <p role="alert" className="text-sm text-red-600">
                {errorRedaccion}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <p className="text-xs text-primary-dark/60">
        Completá al menos un diagnóstico o una observación. Si dejás uno de los
        campos vacío y el otro tiene contenido, se marcará automáticamente como
        “Sin diagnóstico” u “Sin observaciones”.
      </p>

      {errorMessage ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
