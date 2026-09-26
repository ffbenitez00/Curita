// client/src/pages/dashboard/Dashboard.tsx
import { SessionPanel } from '@/components/SessionPanel';

function Dashboard() {
  return (
    <SessionPanel
      title="Panel de administración"
      description="Área global para SUPER_ADMIN."
    />
  );
}

export default Dashboard;
