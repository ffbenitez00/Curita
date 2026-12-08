import { Modal } from '@/components/ui/Modal';
import {
  ETIQUETAS_MOTIVO_OMITIDO,
  formatearFechaCorta,
  rangoHorario,
} from '@/lib/turnos';
import type { CrearTandaResponse, MotivoOmitidoTanda } from '@/types/turno';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  resultado: CrearTandaResponse | null;
};

const ORDEN_MOTIVOS: MotivoOmitidoTanda[] = ['medico', 'consultorio', 'pasado'];

/**
 * Resultado de una tanda: cuantos turnos se crearon y que horarios se
 * omitieron, agrupados por motivo para que el administrador entienda por que.
 */
export function TandaResultadoModal({
  isOpen,
  onOpenChange,
  resultado,
}: Props) {
  const omitidos = resultado?.omitidos ?? [];

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Tanda programada"
      cancelLabel="Cerrar"
    >
      <div className="space-y-4">
        <p className="text-sm text-primary-dark/80">
          Se crearon <strong>{resultado?.creados ?? 0}</strong> turno
          {resultado?.creados === 1 ? '' : 's'}.
        </p>

        {omitidos.length === 0 ? (
          <p className="text-sm text-emerald-700">No hubo horarios omitidos.</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-amber-700">
              Se omitieron {omitidos.length} horario
              {omitidos.length === 1 ? '' : 's'}:
            </p>
            {ORDEN_MOTIVOS.map((motivo) => {
              const delMotivo = omitidos.filter(
                (omitido) => omitido.motivo === motivo,
              );
              if (delMotivo.length === 0) return null;

              return (
                <section key={motivo} className="space-y-1">
                  <h3 className="text-sm font-semibold">
                    {ETIQUETAS_MOTIVO_OMITIDO[motivo]}{' '}
                    <span className="font-normal text-primary-dark/60">
                      ({delMotivo.length})
                    </span>
                  </h3>
                  <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-primary-dark/80">
                    {delMotivo.map((omitido) => (
                      <li
                        key={`${omitido.fecha}-${omitido.horaInicio}`}
                        className="flex justify-between gap-3"
                      >
                        <span>{formatearFechaCorta(omitido.fecha)}</span>
                        <span className="tabular-nums">
                          {rangoHorario(omitido.horaInicio, omitido.horaFin)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
