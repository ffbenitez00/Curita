import { Button, Chip } from '@heroui/react';
import {
  GraduationCap,
  Pencil,
  ShieldCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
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
  onEditar: (usuario: Usuario) => void;
  onGestionarRoles: (usuario: Usuario) => void;
  /** Con `profesionales.gestionar` se muestra la accion de especialidades. */
  puedeGestionarProfesionales?: boolean;
  onGestionarEspecialidades?: (usuario: Usuario) => void;
  onBaja: (usuario: Usuario) => void;
  onReactivar: (usuario: Usuario) => void;
  className?: string;
};

function etiquetaDeRol(rol: string): string {
  return ETIQUETAS_ROL[rol as RolAsignable] ?? rol;
}

export function UsuariosTable({
  usuarios,
  isLoading,
  isError,
  onRetry,
  onEditar,
  onGestionarRoles,
  puedeGestionarProfesionales = false,
  onGestionarEspecialidades,
  onBaja,
  onReactivar,
  className,
}: Props) {
  const columnas = [
    {
      key: 'nombre',
      header: 'Nombre',
      render: (usuario: Usuario) => (
        <div className="min-w-40">
          <p className="font-medium">
            {usuario.nombre} {usuario.apellido}
          </p>
          <p className="text-xs text-primary-dark/60">
            {usuario.email ?? 'Sin email'}
          </p>
          {usuario.tipo === 'medico' && usuario.especialidadIds ? (
            <p className="text-xs text-primary-dark/50">
              {usuario.especialidadIds.length === 0
                ? 'Sin especialidades'
                : `${usuario.especialidadIds.length} especialidad${usuario.especialidadIds.length === 1 ? '' : 'es'}`}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'documento',
      header: 'N° Documento',
      render: (usuario: Usuario) => (
        <span className="text-sm text-primary-dark/80">
          {usuario.numeroDocumento ?? '—'}
        </span>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (usuario: Usuario) => (
        <div className="flex flex-wrap gap-1">
          {usuario.roles.length === 0 ? (
            <span className="text-sm text-primary-dark/50">—</span>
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
      key: 'estado',
      header: 'Estado',
      render: (usuario: Usuario) => (
        <Chip
          size="sm"
          className={usuario.fechaBaja ? 'bg-red-50 text-red-700' : ''}
        >
          {usuario.fechaBaja ? 'Dado de baja' : 'Activo'}
        </Chip>
      ),
    },
  ];

  return (
    <DataTable<Usuario>
      className={className}
      ariaLabel="Profesionales del hospital"
      columns={columnas}
      items={usuarios}
      rowKey={(usuario) => usuario.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={usuarios.length === 0}
      emptyMessage="No hay profesionales en este hospital con los filtros aplicados."
      errorMessage="No se pudo cargar la lista de profesionales."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (usuario) => {
          const dadoDeBaja = usuario.fechaBaja !== null;
          return (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                isDisabled={dadoDeBaja}
                onPress={() => onEditar(usuario)}
                aria-label={`Editar a ${usuario.nombre} ${usuario.apellido}`}
              >
                <Pencil className="size-4" aria-hidden="true" />
                Editar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                isDisabled={dadoDeBaja}
                onPress={() => onGestionarRoles(usuario)}
                aria-label={`Gestionar roles de ${usuario.nombre} ${usuario.apellido}`}
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                Roles
              </Button>
              {puedeGestionarProfesionales &&
              usuario.tipo === 'medico' &&
              onGestionarEspecialidades ? (
                <Button
                  variant="ghost"
                  size="sm"
                  isDisabled={dadoDeBaja}
                  onPress={() => onGestionarEspecialidades(usuario)}
                  aria-label={`Gestionar especialidades de ${usuario.nombre} ${usuario.apellido}`}
                >
                  <GraduationCap className="size-4" aria-hidden="true" />
                  Especialidades
                </Button>
              ) : null}
              {dadoDeBaja ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() => onReactivar(usuario)}
                  aria-label={`Reactivar a ${usuario.nombre} ${usuario.apellido}`}
                >
                  <UserPlus className="size-4" aria-hidden="true" />
                  Reactivar
                </Button>
              ) : (
                <Button
                  variant="danger-soft"
                  size="sm"
                  onPress={() => onBaja(usuario)}
                  aria-label={`Dar de baja a ${usuario.nombre} ${usuario.apellido}`}
                >
                  <UserMinus className="size-4" aria-hidden="true" />
                  Baja
                </Button>
              )}
            </div>
          );
        },
      }}
    />
  );
}
