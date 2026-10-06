import { Route, Routes } from 'react-router';

import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { SectionPlaceholder } from '@/components/dashboard/SectionPlaceholder';
import { PublicLayout } from '@/components/layout/PublicLayout';
import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';
import SinAcceso from '@/pages/SinAcceso';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';
import Cuenta from '@/pages/Cuenta';
import DashboardOverview from '@/pages/dashboard/DashboardOverview';
import Roles from '@/pages/dashboard/Roles';
import Usuarios from '@/pages/dashboard/Usuarios';
import PatientPortal from '@/pages/portal/PatientPortal';
import { RequireArea, RequireAuth, RequireGuest } from '@/routes/guards';

export function AppRoutes() {
  return (
    <Routes>
      {/* Area autenticada: cada area usa su propio layout, sin header ni footer publico */}
      <Route element={<RequireAuth />}>
        <Route path="/sin-acceso" element={<SinAcceso />} />

        {/* `/cuenta` vive fuera de las areas: el mismo perfil y la misma clave
            sirven para el dashboard y para el portal del paciente. */}
        <Route path="/cuenta" element={<Cuenta />} />

        <Route element={<RequireArea area="dashboard" />}>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardOverview />} />
            <Route
              path="hospitales"
              element={
                <SectionPlaceholder
                  title="Hospitales"
                  description="Gestión global de hospitales."
                />
              }
            />
            <Route path="usuarios" element={<Usuarios />} />
            <Route path="roles" element={<Roles />} />
            <Route
              path="pacientes"
              element={
                <SectionPlaceholder
                  title="Pacientes"
                  description="Consulta global de pacientes."
                />
              }
            />
            <Route
              path="profesionales"
              element={
                <SectionPlaceholder
                  title="Profesionales"
                  description="Gestión de profesionales de la salud."
                />
              }
            />
            <Route
              path="farmacia"
              element={
                <SectionPlaceholder
                  title="Farmacia"
                  description="Gestión de farmacia."
                />
              }
            />
            <Route
              path="auditoria"
              element={
                <SectionPlaceholder
                  title="Auditoría"
                  description="Registro de auditoría del sistema."
                />
              }
            />
            <Route
              path="configuracion"
              element={
                <SectionPlaceholder
                  title="Configuración"
                  description="Configuración del sistema."
                />
              }
            />
          </Route>
        </Route>

        <Route element={<RequireArea area="portal" />}>
          <Route path="/portal" element={<PatientPortal />} />
        </Route>
      </Route>

      {/* Rutas publicas con header y footer publico */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />

        <Route element={<RequireGuest />}>
          <Route path="/auth/sign-up" element={<SignUp />} />
          <Route path="/auth/sign-in" element={<SignIn />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
