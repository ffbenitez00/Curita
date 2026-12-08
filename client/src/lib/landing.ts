import type { Session } from '@/types/auth';

// Plan 012: unica redireccion para todo usuario autenticado. El dashboard se
// adapta al rol activo y las rutas que requieren permiso redirigen a este home.
export function resolveLanding(_session: Session): string {
  return '/dashboard';
}
