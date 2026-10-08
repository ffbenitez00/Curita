import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { useAuth } from '@/context/AuthContext';
import { VistaProvider } from '@/context';

const SUPER_ADMIN = 'SUPER_ADMIN';

export function DashboardLayout() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  // El cajon movil se cierra al navegar: cada link del sidebar dispara el
  // `onClose` que baja este estado, sin necesidad de mirar la ruta.
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
        {/* Al imprimir (vista de receta) solo queda la hoja: nav y header se
            ocultan y el main pierde el padding. */}
        <div className="print:hidden">
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="print:hidden">
            <DashboardHeader
              persona={persona}
              rolLabel={rolLabel}
              onSignOut={handleSignOut}
              onMenuOpen={() => setSidebarOpen(true)}
            />
          </div>
          <main className="flex-1 p-6 lg:p-8 print:p-0">
            <Outlet />
          </main>
        </div>
      </div>
    </VistaProvider>
  );
}
