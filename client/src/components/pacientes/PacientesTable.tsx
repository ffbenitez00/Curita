import { CalendarDays, Eye, FlaskConical, History, Pencil } from 'lucide-react';

import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import { etiquetaSexo } from '@/lib/formatos';
import type { SortDescriptor } from '@/lib/tabla';
import type { Paciente } from '@/types/paciente';

type Props = {
  pacientes: Paciente[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onVerFicha: (paciente: Paciente) => void;
  /** Edición de la ficha (`pacientes.gestionar`). */
  onEditar?: (paciente: Paciente) => void;
  /** Recepción con el DNI preseleccionado (`turnos.recepcionar`). */
  onVerTurnos?: (paciente: Paciente) => void;
  /** Estudios con el documento preseleccionado (`estudios.verificar`). */
  onVerEstudios?: (paciente: Paciente) => void;
  /**
   * Historial clínico general (`historial.ver`). El servidor solo lo habilita
   * para administradores o con el paciente recepcionado en el hospital activo.
   */
  onVerHistorial?: (paciente: Paciente) => void;
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
  className?: string;
};

export function PacientesTable({
  pacientes,
  isLoading,
  isError,
  onRetry,
  onVerFicha,
  onEditar,
  onVerTurnos,
  onVerEstudios,
  onVerHistorial,
  sortDescriptor,
  onSortChange,
  className,
}: Props) {
  const columnas = [
    {
      key: 'apellido',
      header: 'Apellido',
      sortValue: (paciente: Paciente) => paciente.apellido,
      render: (paciente: Paciente) => (
        <span className="font-medium">{paciente.apellido}</span>
      ),
    },
    {
      key: 'nombre',
      header: 'Nombre',
      sortValue: (paciente: Paciente) => paciente.nombre,
      render: (paciente: Paciente) => (
        <div className="min-w-40">
          <p className="text-sm text-primary-dark/80">{paciente.nombre}</p>
          <p className="text-xs text-primary-dark/60">
            {etiquetaSexo(paciente.sexo)}
          </p>
        </div>
      ),
    },
    {
      key: 'documento',
      header: 'Documento',
      sortValue: (paciente: Paciente) => paciente.numeroDocumento,
      render: (paciente: Paciente) => (
        <span className="font-mono text-sm whitespace-nowrap">
          {paciente.numeroDocumento.toLocaleString('es-AR')}
        </span>
      ),
    },
    {
      key: 'obraSocial',
      header: 'Obra social',
      sortValue: (paciente: Paciente) => paciente.obraSocial,
      render: (paciente: Paciente) => (
        <p className="text-sm text-primary-dark/80">
          {paciente.obraSocial ?? '—'}
        </p>
      ),
    },
    {
      key: 'contacto',
      header: 'Contacto',
      sortValue: (paciente: Paciente) =>
        [paciente.email, paciente.telefono].filter(Boolean).join(' '),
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
      sorting="server"
      sortDescriptor={sortDescriptor}
      onSortChange={onSortChange}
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
        header: 'Acciones',
        render: (paciente: Paciente) => {
          const acciones: ActionMenuItem[] = [
            {
              id: 'ficha',
              label: 'Ver ficha',
              icon: <Eye className="size-4" />,
              onAction: () => onVerFicha(paciente),
            },
          ];

          if (onEditar) {
            acciones.push({
              id: 'editar',
              label: 'Editar ficha',
              icon: <Pencil className="size-4" />,
              onAction: () => onEditar(paciente),
            });
          }
          if (onVerTurnos) {
            acciones.push({
              id: 'turnos',
              label: 'Turnos',
              icon: <CalendarDays className="size-4" />,
              onAction: () => onVerTurnos(paciente),
            });
          }
          if (onVerEstudios) {
            acciones.push({
              id: 'estudios',
              label: 'Estudios',
              icon: <FlaskConical className="size-4" />,
              onAction: () => onVerEstudios(paciente),
            });
          }
          if (onVerHistorial) {
            acciones.push({
              id: 'historial',
              label: 'Historial clínico',
              icon: <History className="size-4" />,
              onAction: () => onVerHistorial(paciente),
            });
          }

          return (
            <ActionMenu
              ariaLabel={`Acciones de ${paciente.apellido}, ${paciente.nombre}`}
              items={acciones}
            />
          );
        },
      }}
    />
  );
}
