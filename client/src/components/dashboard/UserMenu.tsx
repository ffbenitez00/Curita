import { Button, Chip, Dropdown, Label } from '@heroui/react';
import { LogOut, Settings, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router';

type Props = {
  persona: { nombre: string; apellido: string; email: string | null };
  rolLabel: string | null;
  onSignOut: () => void;
};

export function UserMenu({ persona, rolLabel, onSignOut }: Props) {
  const navigate = useNavigate();

  return (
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
          {rolLabel ? (
            <Chip size="sm" className="mt-1">
              {rolLabel}
            </Chip>
          ) : null}
        </div>
        <Dropdown.Menu
          onAction={(key) => {
            if (key === 'cuenta') {
              navigate('/dashboard/configuracion');
            }
            if (key === 'salir') {
              onSignOut();
            }
          }}
        >
          <Dropdown.Item id="cuenta" textValue="Configuración de la cuenta">
            <Settings className="size-4" aria-hidden="true" />
            <Label>Configuración de la cuenta</Label>
          </Dropdown.Item>
          <Dropdown.Item id="salir" textValue="Cerrar sesión" variant="danger">
            <LogOut className="size-4" aria-hidden="true" />
            <Label>Cerrar sesión</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
