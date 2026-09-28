import { Route, Routes } from 'react-router';

import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { SectionPlaceholder } from '@/components/dashboard/SectionPlaceholder';
import { PublicLayout } from '@/components/layout/PublicLayout';
import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';
import SinAcceso from '@/pages/SinAcceso';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';
import DashboardOverview from '@/pages/dashboard/DashboardOverview';
import HospitalPortal from '@/pages/portal/HospitalPortal';
import HospitalSelect from '@/pages/portal/HospitalSelect';
import PatientPortal from '@/pages/portal/PatientPortal';
import {
  HospitalGuard,
  RequireArea,
  RequireAuth,
  RequireGuest,
} from '@/routes/guards';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />

        <Route element={<RequireGuest />}>
          <Route path="/auth/sign-up" element={<SignUp />} />
          <Route path="/auth/sign-in" element={<SignIn />} />
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/sin-acceso" element={<SinAcceso />} />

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
            <Route
              path="usuarios"
              element={
                <SectionPlaceholder
                  title="Usuarios"
                  description="Gestión global de usuarios."
                />
              }
            />
            <Route
              path="roles"
              element={
                <SectionPlaceholder
                  title="Roles y permisos"
                  description="Administración de roles y permisos."
                />
              }
            />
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

        <Route element={<RequireArea area="staff" />}>
          <Route path="/portal/select" element={<HospitalSelect />} />
          <Route element={<HospitalGuard />}>
            <Route path="/portal/:hospitalId" element={<HospitalPortal />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
