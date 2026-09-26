// client/src/pages/portal/HospitalPortal.tsx
import { Link, useParams } from 'react-router';

import { SessionPanel } from '@/components/SessionPanel';
import { useAuth } from '@/context/AuthContext';

function HospitalPortal() {
  const { session } = useAuth();
  const { hospitalId } = useParams();
  const hospital = session?.hospitales.find((item) => item.id === hospitalId);

  return (
    <SessionPanel
      title={hospital?.nombre ?? 'Portal del hospital'}
      description={
        hospital
          ? `Rol en este hospital: ${hospital.roles.join(', ') || '—'}`
          : 'Portal del hospital.'
      }
    >
      <Link
        className="text-primary block text-center text-sm"
        to="/portal/select"
      >
        Cambiar de hospital
      </Link>
    </SessionPanel>
  );
}

export default HospitalPortal;
