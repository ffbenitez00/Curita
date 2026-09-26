import { Route, Routes } from 'react-router';

import { PublicLayout } from '@/components/layout/PublicLayout';
import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';
import SinAcceso from '@/pages/SinAcceso';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';
import Dashboard from '@/pages/dashboard/Dashboard';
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
          <Route path="/dashboard" element={<Dashboard />} />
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
