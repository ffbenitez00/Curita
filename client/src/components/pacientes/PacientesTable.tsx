import { Button } from '@heroui/react';
import { Eye } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { etiquetaSexo } from '@/lib/formatos';
import type { Paciente } from '@/types/paciente';

type Props = {
  pacientes: Paciente[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onVerFicha: (paciente: Paciente) => void;
  className?: string;
};

export function PacientesTable({
  pacientes,
  isLoading,
  isError,
  onRetry,
  onVerFicha,
  className,
}: Props) {
  const columnas = [
    {
      key: 'paciente',
      header: 'Paciente',
      render: (paciente: Paciente) => (
        <div className="min-w-44">
          <p className="font-medium">
            {paciente.apellido}, {paciente.nombre}
          </p>
          <p className="text-xs text-primary-dark/60">
            {etiquetaSexo(paciente.sexo)}
          </p>
        </div>
      ),
    },
    {
      key: 'documento',
      header: 'Documento',
      render: (paciente: Paciente) => (
        <span className="font-mono text-sm whitespace-nowrap">
          {paciente.numeroDocumento.toLocaleString('es-AR')}
        </span>
      ),
    },
    {
      key: 'obraSocial',
      header: 'Obra social',
      render: (paciente: Paciente) => (
        <p className="text-sm text-primary-dark/80">
          {paciente.obraSocial ?? '—'}
        </p>
      ),
    },
    {
      key: 'contacto',
      header: 'Contacto',
      render: (paciente: Paciente) => (
        <div className="text-sm text-primary-dark/80">
          <p className="min-w-40">{paciente.email ?? '—'}</p>
          <p className="text-xs text-primary-dark/60">
            {paciente.telefono ?? 'Sin teléfono'}
          </p>
        </div>
      ),
    },
  ];

  return (
    <DataTable<Paciente>
      className={className}
      ariaLabel="Listado de pacientes"
      columns={columnas}
      items={pacientes}
      rowKey={(paciente) => paciente.idPersona}
      isLoading={isLoading}
      isError={isError}
      isEmpty={pacientes.length === 0}
      emptyMessage="No hay pacientes que coincidan."
      errorMessage="No se pudo cargar el listado de pacientes."
      onRetry={onRetry}
      actions={{
        header: 'Ficha',
        render: (paciente: Paciente) => (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => onVerFicha(paciente)}
            aria-label={`Ver ficha de ${paciente.apellido}, ${paciente.nombre}`}
          >
            <Eye className="size-4" aria-hidden="true" />
            Ver ficha
          </Button>
        ),
      }}
    />
  );
}
