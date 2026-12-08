import { Chip } from '@heroui/react';
import { Pencil, RotateCcw, Trash2 } from 'lucide-react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import { formatearCuit } from '@/lib/cuit';
import { formatearFechaISO } from '@/lib/formatos';
import type { SortDescriptor } from '@/lib/tabla';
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
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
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
  sortDescriptor,
  onSortChange,
  className,
}: Props) {
  const columnas = [
    {
      key: 'logo',
      header: 'Logo',
      sortValue: (hospital: Hospital) => hospital.logoUrl,
      render: (hospital: Hospital) => (
        <HospitalLogo
          logoUrl={hospital.logoUrl}
          nombre={hospital.nombre}
          size="sm"
          fallback="iniciales"
        />
      ),
    },
    {
      key: 'nombre',
      header: 'Hospital',
      sortValue: (hospital: Hospital) => hospital.nombre,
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
      sortValue: (hospital: Hospital) => hospital.cuit,
      render: (hospital: Hospital) => (
        <span className="font-mono text-sm whitespace-nowrap">
          {formatearCuit(hospital.cuit)}
        </span>
      ),
    },
    {
      key: 'contacto',
      header: 'Contacto',
      sortValue: (hospital: Hospital) =>
        [hospital.email, hospital.telefono].filter(Boolean).join(' '),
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
      sortValue: (hospital: Hospital) =>
        [hospital.direccion, hospital.ciudad].filter(Boolean).join(', '),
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
      sortValue: (hospital: Hospital) => hospital.minutosTolerancia,
      render: (hospital: Hospital) => (
        <Chip size="sm" variant="soft">
          {hospital.minutosTolerancia} min
        </Chip>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      sortValue: (hospital: Hospital) => (hospital.fechaBaja ? 1 : 0),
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
      sorting="server"
      sortDescriptor={sortDescriptor}
      onSortChange={onSortChange}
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
            const acciones: ActionMenuItem[] = [];
            if (dadoDeBaja) {
              if (puedeReactivar && onReactivar) {
                acciones.push({
                  id: 'reactivar',
                  label: 'Reactivar',
                  icon: <RotateCcw className="size-4" />,
                  onAction: () => onReactivar(hospital),
                });
              }
            } else {
              if (puedeEditar) {
                acciones.push({
                  id: 'editar',
                  label: 'Editar',
                  icon: <Pencil className="size-4" />,
                  onAction: () => onEditar(hospital),
                });
              }
              if (puedeBajar) {
                acciones.push({
                  id: 'baja',
                  label: 'Dar de baja',
                  icon: <Trash2 className="size-4" />,
                  variant: 'danger',
                  onAction: () => onBaja(hospital),
                });
              }
            }
            return (
              <ActionMenu
                items={acciones}
                ariaLabel={`Acciones del hospital ${hospital.nombre}`}
              />
            );
          },
        },
      })}
    />
  );
}
