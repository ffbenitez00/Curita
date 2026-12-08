import { Button, Dropdown, Label } from '@heroui/react';
import { HeartPulse, LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { RegistrarPacienteModal } from '@/components/auth/RegistrarPacienteModal';
import { useAuth } from '@/context/AuthContext';

type Props = {
  persona: { nombre: string; apellido: string; email: string | null };
  onSignOut: () => void;
  /** En el header público se ofrece volver al dashboard. */
  incluirDashboard?: boolean;
};

export function UserMenu({
  persona,
  onSignOut,
  incluirDashboard = false,
}: Props) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [registroAbierto, setRegistroAbierto] = useState(false);
  const sinRolPaciente = !session?.roles.some(
    (rol) => rol.nombre === 'PACIENTE',
  );

  return (
    <>
      <Dropdown>
        <Button variant="ghost" size="sm" className="gap-2">
          <UserRound className="size-4" aria-hidden="true" />
          <span className="text-sm font-medium">{persona.nombre}</span>
        </Button>
        <Dropdown.Popover className="min-w-64">
          <div className="border-b border-border px-3 py-2">
            <p className="text-sm font-medium">
              {persona.nombre} {persona.apellido}
            </p>
            {persona.email ? (
              <p className="text-xs text-primary-dark/60">{persona.email}</p>
            ) : null}
          </div>
          <Dropdown.Menu
            onAction={(key) => {
              if (key === 'dashboard') {
                navigate('/dashboard');
              }
              if (key === 'paciente') {
                setRegistroAbierto(true);
              }
              if (key === 'salir') {
                onSignOut();
              }
            }}
          >
            {incluirDashboard ? (
              <Dropdown.Item id="dashboard" textValue="Ir al dashboard">
                <LayoutDashboard className="size-4" aria-hidden="true" />
                <Label>Ir al dashboard</Label>
              </Dropdown.Item>
            ) : null}
            {sinRolPaciente ? (
              <Dropdown.Item
                id="paciente"
                textValue="Registrarse como paciente"
              >
                <HeartPulse className="size-4" aria-hidden="true" />
                <Label>Registrarse como paciente</Label>
              </Dropdown.Item>
            ) : null}
            <Dropdown.Item
              id="salir"
              textValue="Cerrar sesión"
              variant="danger"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <Label>Cerrar sesión</Label>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
      <RegistrarPacienteModal
        isOpen={registroAbierto}
        onOpenChange={setRegistroAbierto}
      />
    </>
  );
}
