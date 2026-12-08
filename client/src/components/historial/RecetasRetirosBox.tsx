import { ReceiptText } from 'lucide-react';

import { HistorialBox } from '@/components/historial/HistorialBox';
import { METADATOS_SECCIONES } from '@/components/historial/secciones';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import { ETIQUETAS_ESTADO_RECETA, type EstadoReceta } from '@/types/receta';
import type { RecetaHistorial } from '@/types/historial';

type Props = {
  recetas: RecetaHistorial[];
};

const ESTILO_ESTADO: Record<EstadoReceta, string> = {
  disponible: 'bg-emerald-50 text-emerald-700',
  consumida: 'bg-slate-100 text-slate-700',
  vencida: 'bg-amber-50 text-amber-800',
};

function ChipEstado({ estado }: { estado: EstadoReceta | null }) {
  if (!estado) {
    return (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
        Sin estado
      </span>
    );
  }
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTILO_ESTADO[estado]}`}
    >
      {ETIQUETAS_ESTADO_RECETA[estado]}
    </span>
  );
}

function presentacionDe(farmaco: RecetaHistorial['farmaco']): string | null {
  if (farmaco.presentacion) return farmaco.presentacion;
  if (farmaco.cantidad != null && farmaco.unidad) {
    return `${farmaco.cantidad} ${farmaco.unidad}`;
  }
  return null;
}

function responsableDe(receta: RecetaHistorial): string {
  if (!receta.ultimoCambioEstado) return '';
  return [
    receta.ultimoCambioEstado.usuarioApellido,
    receta.ultimoCambioEstado.usuarioNombre,
  ]
    .filter(Boolean)
    .join(' ');
}

export function RecetasRetirosBox({ recetas }: Props) {
  const meta = METADATOS_SECCIONES.recetas;

  return (
    <HistorialBox
      titulo={meta.titulo}
      descripcion={meta.descripcion}
      icono={ReceiptText}
      colapsable
      abiertoInicial={false}
    >
      {recetas.length === 0 ? (
        <p className="rounded-lg bg-pale-grey/60 p-4 text-sm text-primary-dark/60">
          Sin recetas registradas.
        </p>
      ) : (
        <div className="space-y-4">
          {recetas.map((receta) => {
            const presentacion = presentacionDe(receta.farmaco);
            const responsable = responsableDe(receta);

            return (
              <article
                key={receta.id}
                className="break-inside-avoid rounded-lg border border-border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {receta.farmaco.nombreComercial}
                    </p>
                    <p className="text-sm text-primary-dark/60">
                      {receta.hospital.nombre} · {receta.medico.apellido},{' '}
                      {receta.medico.nombre}
                      {receta.medico.numeroMatricula
                        ? ` · Matrícula ${receta.medico.numeroMatricula}`
                        : ''}
                    </p>
                  </div>
                  <ChipEstado estado={receta.estado} />
                </div>

                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  {presentacion ? (
                    <div>
                      <dt className="text-xs text-primary-dark/50">
                        Presentación
                      </dt>
                      <dd>{presentacion}</dd>
                    </div>
                  ) : null}
                  {receta.dosis ? (
                    <div>
                      <dt className="text-xs text-primary-dark/50">Dosis</dt>
                      <dd>{receta.dosis}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-xs text-primary-dark/50">Unidades</dt>
                    <dd>
                      {receta.unidades ?? 'Sin tope'} · Retiradas{' '}
                      {receta.unidadesRetiradas}
                      {receta.unidadesPendientes != null
                        ? ` · Pendientes ${receta.unidadesPendientes}`
                        : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-primary-dark/50">
                      Vencimiento
                    </dt>
                    <dd>{formatearFechaISO(receta.fechaVencimiento)}</dd>
                  </div>
                </dl>

                {receta.descripcion ? (
                  <p className="mt-2 text-sm text-primary-dark/70">
                    {receta.descripcion}
                  </p>
                ) : null}

                {receta.ultimoCambioEstado ? (
                  <p className="mt-2 text-xs text-primary-dark/50">
                    Último cambio:{' '}
                    {formatearFechaHora(receta.ultimoCambioEstado.fecha)}
                    {responsable ? ` · ${responsable}` : ''}
                  </p>
                ) : null}

                <details className="mt-3 border-t border-border pt-3" open>
                  <summary className="cursor-pointer text-xs font-semibold tracking-wide text-primary-dark/60 uppercase">
                    Retiros ({receta.retiros.length})
                  </summary>
                  {receta.retiros.length === 0 ? (
                    <p className="mt-2 text-sm text-primary-dark/60">
                      Sin retiros registrados.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-sm">
                      {receta.retiros.map((retiro) => (
                        <li key={retiro.id}>
                          <p>
                            <span className="font-medium">
                              {formatearFechaISO(retiro.fechaRetiro)}
                            </span>{' '}
                            · {retiro.cantidad} unidad
                            {retiro.cantidad === 1 ? '' : 'es'}
                            {retiro.lote
                              ? ` · Lote ${retiro.lote.id.slice(0, 8)}`
                              : ''}
                            {retiro.lote?.fechaVencimiento
                              ? ` · Vence ${formatearFechaISO(
                                  retiro.lote.fechaVencimiento,
                                )}`
                              : ''}
                          </p>
                          {retiro.observacion ? (
                            <p className="text-xs text-primary-dark/60">
                              {retiro.observacion}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </article>
            );
          })}
        </div>
      )}
    </HistorialBox>
  );
}
