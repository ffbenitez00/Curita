import { Button, Chip } from '@heroui/react';
import { Pencil, RotateCcw, Trash2 } from 'lucide-react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { DataTable } from '@/components/ui/DataTable';
import { formatearCuit } from '@/lib/cuit';
import { formatearFechaISO } from '@/lib/formatos';
import type { Hospital } from '@/types/hospital';

type Props = {
  hospitales: Hospital[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Sin `hospitales.editar` la tabla queda en solo lectura. */
  puedeEditar: boolean;
  onEditar: (hospital: Hospital) => void;
  /** Sin `hospitales.baja` no hay botón de baja. */
  puedeBajar: boolean;
  onBaja: (hospital: Hospital) => void;
  /** Sin `hospitales.baja` (reactivar comparte el permiso de baja). */
  puedeReactivar?: boolean;
  onReactivar?: (hospital: Hospital) => void;
  /** Mensaje del estado vacío; por defecto uno genérico del catálogo. */
  emptyMessage?: string;
  className?: string;
};

export function HospitalesTable({
  hospitales,
  isLoading,
  isError,
  onRetry,
  puedeEditar,
  onEditar,
  puedeBajar,
  onBaja,
  puedeReactivar = false,
  onReactivar,
  emptyMessage = 'No hay hospitales cargados.',
  className,
}: Props) {
  const columnas = [
    {
      key: 'logo',
      header: 'Logo',
      render: (hospital: Hospital) => (
        <HospitalLogo
          idHospital={hospital.id}
          nombre={hospital.nombre}
          size="sm"
          fallback="iniciales"
        />
      ),
    },
    {
      key: 'nombre',
      header: 'Hospital',
      render: (hospital: Hospital) => (
        <div className="min-w-48">
          <p className="font-medium">{hospital.nombre}</p>
          <p className="text-xs text-primary-dark/60">
            {hospital.provincia ?? 'Sin provincia'}
          </p>
        </div>
      ),
    },
    {
      key: 'cuit',
      header: 'CUIT',
      render: (hospital: Hospital) => (
        <span className="font-mono text-sm whitespace-nowrap">
          {formatearCuit(hospital.cuit)}
        </span>
      ),
    },
    {
      key: 'contacto',
      header: 'Contacto',
      render: (hospital: Hospital) => (
        <div className="text-sm text-primary-dark/80">
          <p className="min-w-40">{hospital.email ?? '—'}</p>
          <p className="text-xs text-primary-dark/60">
            {hospital.telefono ?? 'Sin teléfono'}
          </p>
        </div>
      ),
    },
    {
      key: 'direccion',
      header: 'Dirección',
      render: (hospital: Hospital) => (
        <p className="text-sm text-primary-dark/80">
          {[hospital.direccion, hospital.ciudad].filter(Boolean).join(', ') ||
            '—'}
        </p>
      ),
    },
    {
      key: 'tolerancia',
      header: 'Tolerancia',
      render: (hospital: Hospital) => (
        <Chip size="sm" variant="soft">
          {hospital.minutosTolerancia} min
        </Chip>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (hospital: Hospital) =>
        hospital.fechaBaja ? (
          <div>
            <Chip
              size="sm"
              className="bg-red-50 text-red-700"
              title={formatearFechaISO(hospital.fechaBaja)}
            >
              Dado de baja
            </Chip>
            <p className="mt-0.5 text-xs text-primary-dark/50">
              {formatearFechaISO(hospital.fechaBaja)}
            </p>
          </div>
        ) : (
          <Chip size="sm" variant="soft" color="success">
            Activo
          </Chip>
        ),
    },
  ];

  return (
    <DataTable<Hospital>
      className={className}
      ariaLabel="Catálogo de hospitales"
      columns={columnas}
      items={hospitales}
      rowKey={(hospital) => hospital.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={hospitales.length === 0}
      emptyMessage={emptyMessage}
      errorMessage="No se pudo cargar el catálogo de hospitales."
      onRetry={onRetry}
      {...((puedeEditar || puedeBajar || puedeReactivar) && {
        actions: {
          header: 'Acciones',
          render: (hospital: Hospital) => {
            const dadoDeBaja = hospital.fechaBaja !== null;
            return (
              <div className="flex items-center gap-1">
                {dadoDeBaja ? (
                  puedeReactivar && onReactivar ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onPress={() => onReactivar(hospital)}
                      aria-label={`Reactivar el hospital ${hospital.nombre}`}
                    >
                      <RotateCcw
                        className="size-4 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span className="text-emerald-600">Reactivar</span>
                    </Button>
                  ) : null
                ) : (
                  <>
                    {puedeEditar ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onPress={() => onEditar(hospital)}
                        aria-label={`Editar el hospital ${hospital.nombre}`}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                        Editar
                      </Button>
                    ) : null}
                    {puedeBajar ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onPress={() => onBaja(hospital)}
                        aria-label={`Dar de baja el hospital ${hospital.nombre}`}
                      >
                        <Trash2
                          className="size-4 text-red-600"
                          aria-hidden="true"
                        />
                        <span className="text-red-600">Dar de baja</span>
                      </Button>
                    ) : null}
                  </>
                )}
              </div>
            );
          },
        },
      })}
    />
  );
}
