import { Chip } from '@heroui/react';

import { DataTable } from '@/components/ui/DataTable';
import {
  agruparPorModulo,
  etiquetaDePermiso,
  etiquetaDeRol,
  type Permiso,
  type RolConPermisos,
} from '@/types/permiso';

function moduloDe(permiso: Permiso): string {
  return permiso.nombre.split('.')[0] ?? permiso.nombre;
}

type Props = {
  permisos: Permiso[];
  roles: RolConPermisos[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  className?: string;
};

/**
 * Catalogo de permisos en solo lectura.
 *
 * No hay alta ni baja desde la UI a proposito: un permiso describe lo que el
 * codigo es capaz de hacer, asi que se siembra y se revisa en el diff. Inventar
 * uno desde el formulario haria que la matriz dejara de corresponder con el
 * codigo que la aplica.
 */
export function PermisosTable({
  permisos,
  roles,
  isLoading,
  isError,
  onRetry,
  className,
}: Props) {
  const porNombre = new Map<string, string[]>();
  for (const rol of roles) {
    for (const nombre of rol.permisos) {
      const lista = porNombre.get(nombre);
      if (lista) {
        lista.push(rol.nombre);
      } else {
        porNombre.set(nombre, [rol.nombre]);
      }
    }
  }

  const modulos = agruparPorModulo(permisos);
  const etiquetaModulo = new Map(
    modulos.map((modulo) => [modulo.clave, modulo.etiqueta]),
  );

  const columnas = [
    {
      key: 'nombre',
      header: 'Permiso',
      sortValue: (permiso: Permiso) => etiquetaDePermiso(permiso.nombre),
      render: (permiso: Permiso) => (
        <div className="min-w-44">
          <p className="font-medium">{etiquetaDePermiso(permiso.nombre)}</p>
          <p className="font-mono text-xs text-primary-dark/60">
            {permiso.nombre}
          </p>
        </div>
      ),
    },
    {
      key: 'modulo',
      header: 'Módulo',
      sortValue: (permiso: Permiso) => {
        const clave = moduloDe(permiso);
        return etiquetaModulo.get(clave) ?? clave;
      },
      render: (permiso: Permiso) => {
        const clave = moduloDe(permiso);
        return (
          <Chip size="sm" variant="soft">
            {etiquetaModulo.get(clave) ?? clave}
          </Chip>
        );
      },
    },
    {
      key: 'descripcion',
      header: 'Descripción',
      sortValue: (permiso: Permiso) => permiso.descripcion,
      render: (permiso: Permiso) => (
        <p className="text-sm text-primary-dark/80">
          {permiso.descripcion ?? '—'}
        </p>
      ),
    },
    {
      key: 'roles',
      header: 'Roles que lo tienen',
      sortValue: (permiso: Permiso) =>
        porNombre.get(permiso.nombre)?.length ?? 0,
      render: (permiso: Permiso) => {
        const asignados = porNombre.get(permiso.nombre) ?? [];
        if (asignados.length === 0) {
          return (
            <span className="text-sm text-primary-dark/50">Sin asignar</span>
          );
        }
        return (
          <div className="flex flex-wrap gap-1">
            {asignados.map((nombre) => (
              <Chip key={nombre} size="sm">
                {etiquetaDeRol(nombre)}
              </Chip>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <DataTable<Permiso>
      className={className}
      ariaLabel="Catálogo de permisos"
      columns={columnas}
      items={permisos}
      rowKey={(permiso) => permiso.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={permisos.length === 0}
      emptyMessage="No hay permisos cargados. Ejecutá el seed para sembrar el catálogo."
      errorMessage="No se pudo cargar el catálogo de permisos."
      onRetry={onRetry}
    />
  );
}
