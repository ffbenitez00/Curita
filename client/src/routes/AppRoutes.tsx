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
import Condiciones from '@/pages/dashboard/Condiciones';
import DashboardOverview from '@/pages/dashboard/DashboardOverview';
import Hospitales from '@/pages/dashboard/Hospitales';
import Farmacia from '@/pages/dashboard/Farmacia';
import Pacientes from '@/pages/dashboard/Pacientes';
import Profesionales from '@/pages/dashboard/Profesionales';
import Recetas from '@/pages/dashboard/Recetas';
import RecetaImprimible from '@/pages/dashboard/RecetaImprimible';
import Roles from '@/pages/dashboard/Roles';
import Usuarios from '@/pages/dashboard/Usuarios';
import PatientPortal from '@/pages/portal/PatientPortal';
import {
  RequireArea,
  RequireAuth,
  RequireGuest,
  RequirePermiso,
} from '@/routes/guards';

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
            {/* Cada ruta con item de nav exige su permiso: ocultar el link no
                protege la URL, y el server vuelve a exigirlo en el endpoint. */}
            <Route element={<RequirePermiso permiso="hospitales.ver" />}>
              <Route path="hospitales" element={<Hospitales />} />
            </Route>
            <Route element={<RequirePermiso permiso="usuarios.ver" />}>
              <Route path="usuarios" element={<Usuarios />} />
            </Route>
            <Route element={<RequirePermiso permiso="roles.ver" />}>
              <Route path="roles" element={<Roles />} />
            </Route>
            <Route element={<RequirePermiso permiso="pacientes.ver" />}>
              <Route path="pacientes" element={<Pacientes />} />
            </Route>
            <Route element={<RequirePermiso permiso="profesionales.ver" />}>
              <Route path="profesionales" element={<Profesionales />} />
            </Route>
            <Route element={<RequirePermiso permiso="farmacos.ver" />}>
              <Route path="farmacia" element={<Farmacia />} />
            </Route>
            <Route element={<RequirePermiso permiso="recetas.ver" />}>
              <Route path="recetas" element={<Recetas />} />
              <Route path="recetas/:id" element={<RecetaImprimible />} />
            </Route>
            <Route element={<RequirePermiso permiso="condiciones.ver" />}>
              <Route path="condiciones" element={<Condiciones />} />
            </Route>
            <Route element={<RequirePermiso permiso="auditoria.ver" />}>
              <Route
                path="auditoria"
                element={
                  <SectionPlaceholder
                    title="Auditoría"
                    description="Registro de auditoría del sistema."
                  />
                }
              />
            </Route>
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
