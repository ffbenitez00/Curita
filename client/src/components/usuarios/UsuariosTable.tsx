import { Chip } from '@heroui/react';
import {
  Eye,
  KeyRound,
  Pencil,
  ShieldCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';

import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import type { SortDescriptor } from '@/lib/tabla';
import {
  ETIQUETAS_ROL,
  type RolAsignable,
  type Usuario,
} from '@/types/usuario';

type Props = {
  usuarios: Usuario[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Abre la ficha de cuenta y roles. */
  onVerDetalle: (usuario: Usuario) => void;
  onEditar: (usuario: Usuario) => void;
  onGestionarRoles: (usuario: Usuario) => void;
  onBaja: (usuario: Usuario) => void;
  onReactivar: (usuario: Usuario) => void;
  onResetPassword?: (usuario: Usuario) => void;
  puedeEditar?: boolean;
  puedeGestionarRoles?: boolean;
  /** Habilitar/deshabilitar: solo SUPER_ADMIN en contexto global. */
  puedeCambiarEstado?: boolean;
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
  className?: string;
};

function etiquetaDeRol(rol: string): string {
  return ETIQUETAS_ROL[rol as RolAsignable] ?? rol;
}

function tieneAccesoGlobal(usuario: Usuario): boolean {
  return (
    usuario.roles.includes('SUPER_ADMIN') ||
    usuario.asignaciones.some((asignacion) => asignacion.idHospital === null)
  );
}

export function UsuariosTable({
  usuarios,
  isLoading,
  isError,
  onRetry,
  onVerDetalle,
  onEditar,
  onGestionarRoles,
  onBaja,
  onReactivar,
  onResetPassword,
  puedeEditar = false,
  puedeGestionarRoles = false,
  puedeCambiarEstado = false,
  sortDescriptor,
  onSortChange,
  className,
}: Props) {
  const columnas = [
    {
      key: 'apellido',
      header: 'Apellido',
      sortValue: (usuario: Usuario) => usuario.apellido,
      render: (usuario: Usuario) => (
        <span className="font-medium">{usuario.apellido}</span>
      ),
    },
    {
      key: 'nombre',
      header: 'Nombre',
      sortValue: (usuario: Usuario) => usuario.nombre,
      render: (usuario: Usuario) => (
        <span className="text-sm text-primary-dark/80">{usuario.nombre}</span>
      ),
    },
    {
      key: 'documento',
      header: 'Documento',
      sortValue: (usuario: Usuario) => usuario.numeroDocumento,
      render: (usuario: Usuario) => (
        <span className="text-sm text-primary-dark/80">
          {usuario.numeroDocumento ?? '—'}
        </span>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      sortValue: (usuario: Usuario) => usuario.email,
      render: (usuario: Usuario) => (
        <span className="text-sm text-primary-dark/80">
          {usuario.email ?? '—'}
        </span>
      ),
    },
    {
      key: 'estado',
      header: 'Estado de cuenta',
      sortValue: (usuario: Usuario) => (usuario.fechaBaja ? 1 : 0),
      render: (usuario: Usuario) => (
        <Chip
          size="sm"
          className={
            usuario.fechaBaja
              ? 'bg-red-50 text-red-700'
              : 'bg-emerald-50 text-emerald-700'
          }
        >
          {usuario.fechaBaja ? 'Deshabilitada' : 'Activa'}
        </Chip>
      ),
    },
    {
      key: 'roles',
      header: 'Roles asignados',
      sortValue: (usuario: Usuario) => usuario.roles.join(' '),
      render: (usuario: Usuario) => (
        <div className="flex min-w-40 flex-wrap gap-1">
          {usuario.roles.length === 0 ? (
            <span className="text-sm text-amber-700">Sin roles</span>
          ) : (
            usuario.roles.map((rol) => (
              <Chip key={rol} size="sm">
                {etiquetaDeRol(rol)}
              </Chip>
            ))
          )}
        </div>
      ),
    },
    {
      key: 'hospitales',
      header: 'Hospitales asociados',
      sortValue: (usuario: Usuario) =>
        [
          tieneAccesoGlobal(usuario) ? 'Global' : '',
          ...usuario.hospitales.map((hospital) => hospital.nombre),
        ]
          .filter(Boolean)
          .join(' '),
      render: (usuario: Usuario) => (
        <div className="flex max-w-64 flex-wrap gap-1">
          {tieneAccesoGlobal(usuario) ? (
            <Chip size="sm" className="bg-sky-50 text-sky-800">
              Global
            </Chip>
          ) : null}
          {usuario.hospitales.map((hospital) => (
            <Chip key={hospital.id} size="sm">
              {hospital.nombre}
            </Chip>
          ))}
          {!tieneAccesoGlobal(usuario) && usuario.hospitales.length === 0 ? (
            <span className="text-sm text-primary-dark/50">—</span>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <DataTable<Usuario>
      className={className}
      ariaLabel="Usuarios del sistema"
      sorting="server"
      sortDescriptor={sortDescriptor}
      onSortChange={onSortChange}
      columns={columnas}
      items={usuarios}
      rowKey={(usuario) => usuario.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={usuarios.length === 0}
      emptyMessage="No hay usuarios con los filtros aplicados."
      errorMessage="No se pudo cargar la lista de usuarios."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (usuario) => {
          const dadoDeBaja = usuario.fechaBaja !== null;
          const acciones: ActionMenuItem[] = [
            {
              id: 'ver',
              label: 'Ver ficha',
              icon: <Eye className="size-4" />,
              onAction: () => onVerDetalle(usuario),
            },
          ];

          if (puedeEditar) {
            acciones.push({
              id: 'editar',
              label: 'Editar',
              icon: <Pencil className="size-4" />,
              isDisabled: dadoDeBaja,
              onAction: () => onEditar(usuario),
            });
          }
          if (puedeGestionarRoles) {
            acciones.push({
              id: 'roles',
              label: 'Roles',
              icon: <ShieldCheck className="size-4" />,
              onAction: () => onGestionarRoles(usuario),
            });
          }
          if (onResetPassword) {
            acciones.push({
              id: 'password',
              label: 'Contraseña',
              icon: <KeyRound className="size-4" />,
              isDisabled: dadoDeBaja,
              onAction: () => onResetPassword(usuario),
            });
          }
          if (puedeCambiarEstado) {
            acciones.push(
              dadoDeBaja
                ? {
                    id: 'reactivar',
                    label: 'Reactivar',
                    icon: <UserPlus className="size-4" />,
                    onAction: () => onReactivar(usuario),
                  }
                : {
                    id: 'baja',
                    label: 'Dar de baja',
                    icon: <UserMinus className="size-4" />,
                    variant: 'danger',
                    onAction: () => onBaja(usuario),
                  },
            );
          }

          return (
            <ActionMenu
              items={acciones}
              ariaLabel={`Acciones de ${usuario.nombre} ${usuario.apellido}`}
            />
          );
        },
      }}
    />
  );
}
