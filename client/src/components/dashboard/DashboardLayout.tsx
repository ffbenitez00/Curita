import { Outlet, useNavigate } from 'react-router';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { useAuth } from '@/context/AuthContext';
import { VistaProvider } from '@/context';

const SUPER_ADMIN = 'SUPER_ADMIN';

export function DashboardLayout() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    navigate('/auth/sign-in', { replace: true });
  };

  const persona = session?.persona ?? {
    nombre: 'Usuario',
    apellido: '',
    email: null,
  };
  const rolLabel = session?.roles.some(
    (rol) => rol.nombre === SUPER_ADMIN && rol.idHospital === null,
  )
    ? SUPER_ADMIN
    : null;

  return (
    <VistaProvider>
      <div className="flex min-h-screen bg-pale-grey text-darkest-primary">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            persona={persona}
            rolLabel={rolLabel}
            onSignOut={handleSignOut}
          />
          <main className="flex-1 p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </VistaProvider>
  );
}
