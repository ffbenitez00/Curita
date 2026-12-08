// client/src/components/SessionPanel.tsx
import { Button, Card } from '@heroui/react';
import { HeartPulse } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { RegistrarPacienteModal } from '@/components/auth/RegistrarPacienteModal';
import { useAuth } from '@/context/AuthContext';

type Props = {
  title: string;
  description: string;
  children?: ReactNode;
};

export function SessionPanel({ title, description, children }: Props) {
  const navigate = useNavigate();
  const { session, signOut } = useAuth();
  const [registroAbierto, setRegistroAbierto] = useState(false);
  const sinRolPaciente = !session?.roles.some(
    (rol) => rol.nombre === 'PACIENTE',
  );

  const handleSignOut = () => {
    signOut();
    navigate('/auth/sign-in', { replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>{title}</Card.Title>
          <Card.Description>{description}</Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4">
          {session ? (
            <div className="space-y-1 text-sm text-gray-600">
              <p>
                {session.persona.nombre} {session.persona.apellido}
              </p>
              <p>
                Roles:{' '}
                {session.roles.map((rol) => rol.nombre).join(', ') || '—'}
              </p>
              {session.usuario.mustChangePassword ? (
                <p className="text-amber-700">
                  Tenés que cambiar tu contraseña inicial.
                </p>
              ) : null}
            </div>
          ) : null}
          {children}
          {sinRolPaciente ? (
            <Button
              variant="primary"
              className="w-full"
              onPress={() => setRegistroAbierto(true)}
            >
              <HeartPulse className="size-4" aria-hidden="true" />
              Registrarse como paciente
            </Button>
          ) : null}
          <Button
            variant="secondary"
            className="w-full"
            onPress={() => navigate('/dashboard/configuracion')}
          >
            Configurar mi cuenta
          </Button>
          <Button variant="ghost" className="w-full" onPress={handleSignOut}>
            Cerrar sesión
          </Button>
          <RegistrarPacienteModal
            isOpen={registroAbierto}
            onOpenChange={setRegistroAbierto}
          />
        </Card.Content>
      </Card>
    </main>
  );
}
