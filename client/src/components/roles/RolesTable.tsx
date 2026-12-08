import { Chip } from '@heroui/react';
import { ShieldCheck } from 'lucide-react';

import { ActionMenu } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import {
  etiquetaDePermiso,
  etiquetaDeRol,
  type RolConPermisos,
} from '@/types/permiso';

type Props = {
  roles: RolConPermisos[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onGestionarPermisos: (rol: RolConPermisos) => void;
  className?: string;
};

export function RolesTable({
  roles,
  isLoading,
  isError,
  onRetry,
  onGestionarPermisos,
  className,
}: Props) {
  const columnas = [
    {
      key: 'nombre',
      header: 'Rol',
      sortValue: (rol: RolConPermisos) => rol.nombre,
      render: (rol: RolConPermisos) => (
        <div className="min-w-40">
          <p className="font-medium">{etiquetaDeRol(rol.nombre)}</p>
          <p className="text-xs text-primary-dark/60">{rol.nombre}</p>
        </div>
      ),
    },
    {
      key: 'descripcion',
      header: 'Descripción',
      sortValue: (rol: RolConPermisos) => rol.descripcion,
      render: (rol: RolConPermisos) => (
        <p className="text-sm text-primary-dark/80">{rol.descripcion ?? '—'}</p>
      ),
    },
    {
      key: 'permisos',
      header: 'Permisos',
      sortValue: (rol: RolConPermisos) => rol.permisos.length,
      render: (rol: RolConPermisos) => (
        <div className="flex flex-wrap items-center gap-1">
          <Chip size="sm" className="bg-primary-dark/5 text-primary-dark">
            {rol.permisos.length}
          </Chip>
          {rol.permisos.slice(0, 3).map((nombre) => (
            <Chip key={nombre} size="sm" variant="soft">
              {etiquetaDePermiso(nombre)}
            </Chip>
          ))}
          {rol.permisos.length > 3 ? (
            <span className="text-xs text-primary-dark/50">
              +{rol.permisos.length - 3}
            </span>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <DataTable<RolConPermisos>
      className={className}
      ariaLabel="Roles del sistema"
      columns={columnas}
      items={roles}
      rowKey={(rol) => rol.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={roles.length === 0}
      emptyMessage="No hay roles cargados."
      errorMessage="No se pudo cargar la lista de roles."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (rol) => (
          <ActionMenu
            ariaLabel={`Acciones de ${rol.nombre}`}
            items={[
              {
                id: 'permisos',
                label: 'Permisos',
                icon: <ShieldCheck className="size-4" />,
                onAction: () => onGestionarPermisos(rol),
              },
            ]}
          />
        ),
      }}
    />
  );
}
