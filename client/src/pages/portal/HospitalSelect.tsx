// client/src/pages/portal/HospitalSelect.tsx
import { Link } from 'react-router';

import { SessionPanel } from '@/components/SessionPanel';
import { useAuth } from '@/context/AuthContext';

function HospitalSelect() {
  const { session } = useAuth();

  return (
    <SessionPanel
      title="Elegí un hospital"
      description="Tenés acceso a más de un hospital."
    >
      <ul className="space-y-2">
        {session?.hospitales.map((hospital) => (
          <li key={hospital.id}>
            <Link
              className="block rounded-md border p-2 text-center text-sm hover:bg-gray-50"
              to={`/portal/${hospital.id}`}
            >
              {hospital.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </SessionPanel>
  );
}

export default HospitalSelect;
