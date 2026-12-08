import { Spinner } from '@heroui/react';
import { Navigate, Outlet, useParams, useSearchParams } from 'react-router';

import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';
import { resolveLanding } from '@/lib/landing';
import { VISTAS_POR_ORIGEN_RECETA, resolverOrigenReceta } from '@/lib/recetas';
import { idVista } from '@/lib/vista-utils';
import { RolNoSeleccionado } from '@/components/dashboard/RolNoSeleccionado';
import type { Session } from '@/types/auth';

type Area = 'staff' | 'dashboard';

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner />
    </div>
  );
}

function puedeAcceder(session: Session, area: Area): boolean {
  if (area === 'dashboard') {
    // Plan 012: todo usuario autenticado entra al dashboard; el acceso fino a
    // cada vista lo deciden los `RequirePermiso` con el rol activo.
    return true;
  }
  return session.hospitales.length > 0;
}

export function RequireAuth() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <Loading />;
  }
  if (status === 'unauthenticated') {
    return <Navigate to="/auth/sign-in" replace />;
  }
  return <Outlet />;
}

export function RequireGuest() {
  const { status, session } = useAuth();

  if (status === 'loading') {
    return <Loading />;
  }
  if (status === 'authenticated' && session) {
    return <Navigate to={resolveLanding(session)} replace />;
  }
  return <Outlet />;
}

export function RequireArea({ area }: { area: Area }) {
  const { session } = useAuth();

  if (!session) {
    return <Navigate to="/auth/sign-in" replace />;
  }
  if (!puedeAcceder(session, area)) {
    return <Navigate to={resolveLanding(session)} replace />;
  }
  return <Outlet />;
}

/**
 * La autoridad de acceso a una vista es el permiso, no el rol: ocultar el link
 * del sidebar no protege la URL. Toda ruta con item de nav se envuelve en este
 * guard, y el server vuelve a exigir el mismo permiso en el endpoint.
 *
 * Evalua los permisos del rol de la vista activa (`SessionRol.permisos`): los
 * de otro rol asignado no habilitan la ruta (por eso las rutas corren dentro de
 * `DashboardLayout`/`VistaProvider`). `roles`, cuando se indica, acota además
 * qué roles pueden entrar aunque compartan el permiso (caso de vistas con
 * acciones de administración y de recepción en la misma pantalla).
 *
 * - Rol activo con el permiso (y en `roles`, si se indicó) → renderiza la ruta (`Outlet`).
 * - Otro rol asignado lo tiene → banner en-ruta `RolNoSeleccionado` con el CTA
 *   "Cambiar a `<rol>`" (es el mismo caso que el 403 `ROL_NO_SELECCIONADO` del
 *   server: operar con la vista equivocada).
 * - Ningún rol lo tiene → home del usuario, igual que `RequireArea`.
 */
export function RequirePermiso({
  permiso,
  roles,
}: {
  permiso: string;
  roles?: string[];
}) {
  const { session } = useAuth();
  const { vistaActiva } = useVista();

  if (!session) {
    return <Navigate to="/auth/sign-in" replace />;
  }
  const rolDeLaVista = session.roles.find(
    (rol) => rol.id === vistaActiva?.idRol,
  );
  const cumpleRoles = (nombre: string) => !roles || roles.includes(nombre);
  if (
    rolDeLaVista?.permisos.includes(permiso) &&
    cumpleRoles(rolDeLaVista.nombre)
  ) {
    return <Outlet />;
  }
  const rolesQueCubren = session.roles.filter(
    (rol) => rol.permisos.includes(permiso) && cumpleRoles(rol.nombre),
  );
  if (rolesQueCubren.length > 0) {
    return (
      <RolNoSeleccionado
        rolesSugeridos={rolesQueCubren.map((rol) =>
          idVista(rol.id, rol.idHospital),
        )}
      />
    );
  }
  return <Navigate to={resolveLanding(session)} replace />;
}

/**
 * La vista imprimible comparte ruta (`/dashboard/recetas/:id`) con los tres
 * listados. La guarda se elige según el `origen` (o el rol activo, si no viene),
 * para que un PACIENTE no pueda colarse en "Recetas" cambiando la URL.
 */
export function RequireRecetaImpresion() {
  const [searchParams] = useSearchParams();
  const { vistaActiva } = useVista();
  const origen = resolverOrigenReceta(
    searchParams.get('origen'),
    vistaActiva?.nombre,
  );
  const roles = VISTAS_POR_ORIGEN_RECETA[origen].roles;
  return <RequirePermiso permiso="recetas.ver" roles={roles} />;
}

export function HospitalGuard() {
  const { session } = useAuth();
  const { hospitalId } = useParams();

  if (!session) {
    return <Navigate to="/auth/sign-in" replace />;
  }
  const tieneAcceso = session.hospitales.some(
    (hospital) => hospital.id === hospitalId,
  );
  if (!tieneAcceso) {
    return <Navigate to={resolveLanding(session)} replace />;
  }
  return <Outlet />;
}
