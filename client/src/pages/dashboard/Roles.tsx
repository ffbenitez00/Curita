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
            onGestionarPermisos={setRol}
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
        isOpen={rol !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setRol(null);
        }}
        rol={rol}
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
