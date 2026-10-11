import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { useAuth } from '@/context/AuthContext';
import { VistaProvider } from '@/context';

/** Modo iconos del sidebar (persistido): `true` = solo iconos (`w-16`). */
const SIDEBAR_MINIMIZADA_KEY = 'curita.sidebar.minimizada';

export function DashboardLayout() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  // El cajon movil se cierra al navegar: cada link del sidebar dispara el
  // `onClose` que baja este estado, sin necesidad de mirar la ruta.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [minimizada, setMinimizada] = useState(
    () => localStorage.getItem(SIDEBAR_MINIMIZADA_KEY) === 'true',
  );

  useEffect(() => {
    localStorage.setItem(SIDEBAR_MINIMIZADA_KEY, String(minimizada));
  }, [minimizada]);

  const handleSignOut = () => {
    signOut();
    navigate('/auth/sign-in', { replace: true });
  };

  const persona = session?.persona ?? {
    nombre: 'Usuario',
    apellido: '',
    email: null,
  };

  return (
    <VistaProvider>
      <div className="flex min-h-screen bg-pale-grey text-darkest-primary">
        {/* Al imprimir (vista de receta) solo queda la hoja: nav y header se
            ocultan y el main pierde el padding. */}
        <div className="print:hidden">
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            minimizada={minimizada}
            onToggleMinimizada={() => setMinimizada((prev) => !prev)}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="print:hidden">
            <DashboardHeader
              persona={persona}
              minimizada={minimizada}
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
