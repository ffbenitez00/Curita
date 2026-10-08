import { Spinner } from '@heroui/react';
import { Navigate, Outlet, useParams } from 'react-router';

import { useAuth } from '@/context/AuthContext';
import { resolveLanding } from '@/lib/landing';
import { ROLES_STAFF } from '@/lib/vista-utils';
import type { Session } from '@/types/auth';

type Area = 'portal' | 'staff' | 'dashboard';

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner />
    </div>
  );
}

function tieneRolGlobal(session: Session, nombre: string): boolean {
  return session.roles.some(
    (rol) => rol.idHospital === null && rol.nombre === nombre,
  );
}

function tieneVistaStaff(session: Session): boolean {
  return session.roles.some(
    (rol) => rol.idHospital !== null && ROLES_STAFF.includes(rol.nombre),
  );
}

function puedeAcceder(session: Session, area: Area): boolean {
  if (area === 'dashboard') {
    return tieneRolGlobal(session, 'SUPER_ADMIN') || tieneVistaStaff(session);
  }
  if (area === 'portal') {
    return tieneRolGlobal(session, 'PACIENTE');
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
 * Sin permiso se redirige al home del rol, igual que `RequireArea`.
 */
export function RequirePermiso({ permiso }: { permiso: string }) {
  const { session } = useAuth();

  if (!session) {
    return <Navigate to="/auth/sign-in" replace />;
  }
  if (!session.permisos.includes(permiso)) {
    return <Navigate to={resolveLanding(session)} replace />;
  }
  return <Outlet />;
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
