import { Tabs } from '@heroui/react';
import { useState } from 'react';

import { PermisosTable } from '@/components/roles/PermisosTable';
import { RolPermisosModal } from '@/components/roles/RolPermisosModal';
import { RolesTable } from '@/components/roles/RolesTable';
import {
  useEsSuperAdminGlobal,
  usePermisos,
  useReemplazarPermisos,
  useRoles,
} from '@/hooks/usePermisos';
import { mensajeDeError } from '@/lib/api-errors';
import type { RolConPermisos } from '@/types/permiso';

type Pestana = 'roles' | 'permisos';

export default function Roles() {
  const [pestana, setPestana] = useState<Pestana>('roles');
  const [rol, setRol] = useState<RolConPermisos | null>(null);

  const {
    roles,
    isPending: rolesPending,
    isError: rolesError,
    refetch,
  } = useRoles();
  const {
    permisos,
    isPending: permisosPending,
    isError: permisosError,
    refetch: reintentarPermisos,
  } = usePermisos();
  const reemplazar = useReemplazarPermisos();
  const puedeEditar = useEsSuperAdminGlobal();

  function guardar(idsPermiso: string[]) {
    if (!rol) return;
    reemplazar.mutate(
      { idRol: rol.id, permisos: idsPermiso },
      // El modal se cierra recien cuando el server acepto: si falla, el
      // borrador sigue ahi para corregir y reintentar.
      { onSuccess: () => setRol(null) },
    );
  }

  /**
   * Al abrir el modal se piden los datos frescos: con un staleTime de minutos
   * la cache podria no reflejar la BD actual. `setRol` guarda solo el id de la
   * referencia; el objeto que ve el dialogo se resuelve contra `roles`, asi
   * que cuando el refetch llega, `rol.permisos` se actualiza y los checkboxes
   * se recalculan (el borrador XOR no pisa lo que ya tildo el usuario).
   */
  function gestionarPermisos(rolSeleccionado: RolConPermisos) {
    void refetch();
    void reintentarPermisos();
    setRol(rolSeleccionado);
  }

  // Rol abierto siempre desde la lista vigente: si el refetch trajo permisos
  // distintos a los de la cache, el modal los ve sin reabrirse. El `?? rol`
  // cubre el caso de que la lista este vacia durante un error.
  const rolAbierto =
    rol === null ? null : (roles.find((item) => item.id === rol.id) ?? rol);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Roles y permisos</h1>
        <p className="text-sm text-primary-dark/60">
          Los roles y los permisos son del sistema: los mismos para todos los
          hospitales.
        </p>
      </header>

      {!permisosPending && permisos.length === 0 ? (
        <p
          role="status"
          className="rounded-lg border border-border bg-pure-white p-4 text-sm text-primary-dark/70"
        >
          El catálogo de permisos está vacío. Ejecutá{' '}
          <code className="font-mono">npm run db:seed</code> en el servidor para
          sembrarlo.
        </p>
      ) : null}

      <Tabs
        aria-label="Gestión de roles y permisos"
        selectedKey={pestana}
        onSelectionChange={(key) => setPestana(String(key) as Pestana)}
      >
        <Tabs.List>
          <Tabs.Tab id="roles">Roles</Tabs.Tab>
          <Tabs.Tab id="permisos">Permisos</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel id="roles">
          <RolesTable
            roles={roles}
            // El modal resuelve los nombres del rol contra el catalogo para
            // armar el borrador: sin catalogo no hay nada que editar.
            isLoading={rolesPending || permisosPending}
            isError={rolesError || permisosError}
            onRetry={() => void refetch()}
            onGestionarPermisos={gestionarPermisos}
          />
        </Tabs.Panel>

        <Tabs.Panel id="permisos">
          <PermisosTable
            permisos={permisos}
            roles={roles}
            isLoading={permisosPending || rolesPending}
            isError={permisosError || rolesError}
            onRetry={() => void reintentarPermisos()}
          />
        </Tabs.Panel>
      </Tabs>

      <RolPermisosModal
        isOpen={rolAbierto !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setRol(null);
        }}
        rol={rolAbierto}
        permisos={permisos}
        puedeEditar={puedeEditar}
        isSaving={reemplazar.isPending}
        isError={reemplazar.isError}
        errorMessage={mensajeDeError(reemplazar.error)}
        onGuardar={guardar}
      />
    </div>
  );
}
