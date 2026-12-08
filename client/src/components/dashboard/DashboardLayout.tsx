import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router';

import { AsistenteIA } from '@/components/dashboard/AsistenteIA';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { SeleccionContexto } from '@/components/dashboard/SeleccionContexto';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { useAuth } from '@/context/AuthContext';
import { IaFormulariosProvider } from '@/context/IaFormulariosContext';
import { useVista, VistaProvider } from '@/context';
import { useAsistenteIA } from '@/hooks/useAsistenteIA';
import { usePreferenciaAsistente } from '@/hooks/usePreferenciaAsistente';

/** Modo iconos del sidebar (persistido): `true` = solo iconos (`w-16`). */
const SIDEBAR_MINIMIZADA_KEY = 'curita.sidebar.minimizada';

function DashboardShell() {
  const { session, signOut } = useAuth();
  const { vistas, vistaActiva, requiereSeleccion } = useVista();
  const { habilitado: asistenteHabilitado } = usePreferenciaAsistente();
  const asistente = useAsistenteIA(
    asistenteHabilitado,
    vistaActiva?.id ?? null,
    session?.usuario.id ?? null,
  );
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
    <IaFormulariosProvider formularios={asistente.formularios}>
      {/* El shell ocupa exactamente el alto de la ventana: el documento no
          scrollea nunca y el único scroll es el de `main`. Así el sidebar queda
          fijo y no aparecen dos scrolls anidados (página + listado). */}
      <div className="flex h-dvh overflow-hidden bg-pale-grey text-darkest-primary print:block print:h-auto print:overflow-visible">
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
        <div className="flex min-w-0 flex-1 flex-col print:block">
          <div className="shrink-0 print:hidden">
            <DashboardHeader
              persona={persona}
              minimizada={minimizada}
              onSignOut={handleSignOut}
              onMenuOpen={() => setSidebarOpen(true)}
            />
          </div>
          <main className="min-h-0 flex-1 overflow-y-auto p-6 lg:p-8 print:overflow-visible print:p-0">
            {vistas.length === 0 ? (
              <p className="rounded-lg border border-border bg-pure-white p-8 text-center text-sm text-primary-dark/60">
                Sin roles asignados. Contactá al administrador.
              </p>
            ) : requiereSeleccion && !vistaActiva ? (
              <SeleccionContexto />
            ) : vistaActiva ? (
              <Outlet />
            ) : null}
          </main>
        </div>
        {asistenteHabilitado && vistaActiva ? (
          <AsistenteIA
            isOpen={asistente.abierto}
            onOpenChange={asistente.setAbierto}
            nombre={persona.nombre}
            rutas={asistente.rutas}
            respuesta={asistente.respuesta}
            historial={asistente.historial}
            error={asistente.error}
            isLoading={asistente.isLoading}
            onConsultar={asistente.consultar}
            onLimpiarHistorial={asistente.limpiar}
          />
        ) : null}
      </div>
    </IaFormulariosProvider>
  );
}

export function DashboardLayout() {
  return (
    <VistaProvider>
      <DashboardShell />
    </VistaProvider>
  );
}
