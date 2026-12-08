import { Chip } from '@heroui/react';

import { Modal } from '@/components/ui/Modal';
import type { FarmacoDetalle } from '@/types/farmaco';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** `null` mientras `GET /farmacos/:id` está en vuelo. */
  detalle: FarmacoDetalle | null;
  isLoading: boolean;
};

function Cantidad({
  cantidad,
  unidad,
}: {
  cantidad: number | null;
  unidad: string | null;
}) {
  if (cantidad === null || cantidad === undefined) return '—';
  return `${cantidad}${unidad ? ` ${unidad}` : ''}`;
}

function ListaNombres({ nombres }: { nombres: string[] }) {
  if (nombres.length === 0) {
    return <p className="text-sm text-primary-dark/60">Ninguna.</p>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {nombres.map((nombre) => (
        <Chip
          key={nombre}
          size="sm"
          className="bg-primary-dark/5 text-primary-dark"
        >
          {nombre}
        </Chip>
      ))}
    </div>
  );
}

export function FarmacoFichaModal({
  isOpen,
  onOpenChange,
  detalle,
  isLoading,
}: Props) {
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={detalle?.nombreComercial ?? 'Fármaco'}
      description={
        detalle
          ? [detalle.presentacion, detalle.laboratorio]
              .filter(Boolean)
              .join(' · ')
          : undefined
      }
      cancelLabel="Cerrar"
    >
      {isLoading && !detalle ? (
        <p className="text-sm text-primary-dark/60">Cargando ficha…</p>
      ) : detalle ? (
        <div className="space-y-5">
          <section className="space-y-1">
            <h4 className="text-sm font-medium">GTIN</h4>
            <p className="font-mono text-sm text-primary-dark/80">
              {detalle.gtin}
            </p>
          </section>

          <section className="space-y-1">
            <h4 className="text-sm font-medium">Presentación</h4>
            <p className="text-sm text-primary-dark/80">
              {detalle.presentacion ?? '—'}
            </p>
          </section>

          <section className="space-y-1">
            <h4 className="text-sm font-medium">Contenido del envase</h4>
            <p className="text-sm text-primary-dark/80">
              <Cantidad cantidad={detalle.cantidad} unidad={detalle.unidad} />
            </p>
          </section>

          {detalle.descripcion ? (
            <section className="space-y-1">
              <h4 className="text-sm font-medium">Descripción</h4>
              <p className="text-sm text-primary-dark/80">
                {detalle.descripcion}
              </p>
            </section>
          ) : null}

          <section className="space-y-2">
            <h4 className="text-sm font-medium">Principios activos</h4>
            {detalle.principiosActivos.length === 0 ? (
              <p className="text-sm text-primary-dark/60">Sin datos.</p>
            ) : (
              <ul className="space-y-1">
                {detalle.principiosActivos.map((pa) => (
                  <li
                    key={pa.id}
                    className="flex justify-between gap-4 text-sm"
                  >
                    <span className="text-primary-dark/80">{pa.nombre}</span>
                    <span className="shrink-0 text-primary-dark/60">
                      <Cantidad cantidad={pa.cantidad} unidad={pa.unidad} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h4 className="text-sm font-medium">Excipientes</h4>
            {detalle.excipientes.length === 0 ? (
              <p className="text-sm text-primary-dark/60">Sin datos.</p>
            ) : (
              <ul className="space-y-1">
                {detalle.excipientes.map((excipiente) => (
                  <li
                    key={excipiente.id}
                    className="flex justify-between gap-4 text-sm"
                  >
                    <span className="text-primary-dark/80">
                      {excipiente.nombre}
                      {excipiente.funcion ? (
                        <span className="text-primary-dark/60">
                          {' '}
                          · {excipiente.funcion}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-primary-dark/60">
                      <Cantidad
                        cantidad={excipiente.cantidad}
                        unidad={excipiente.unidad}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h4 className="text-sm font-medium">Contraindicado en</h4>
            <ListaNombres
              nombres={detalle.contraindicadoEn.map((c) => c.nombre)}
            />
          </section>

          <section className="space-y-2">
            <h4 className="text-sm font-medium">No administrar con</h4>
            <ListaNombres
              nombres={detalle.contraindicadoCon.map((c) => c.nombreComercial)}
            />
          </section>
        </div>
      ) : null}
    </Modal>
  );
}
