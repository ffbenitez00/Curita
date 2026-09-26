// client/src/components/SessionPanel.tsx
import { Button, Card } from '@heroui/react';
import { useNavigate } from 'react-router';

import { useAuth } from '@/context/AuthContext';
import type { ReactNode } from 'react';

type Props = {
  title: string;
  description: string;
  children?: ReactNode;
};

export function SessionPanel({ title, description, children }: Props) {
  const navigate = useNavigate();
  const { session, signOut } = useAuth();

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
            </div>
          ) : null}
          {children}
          <Button variant="ghost" className="w-full" onPress={handleSignOut}>
            Cerrar sesión
          </Button>
        </Card.Content>
      </Card>
    </main>
  );
}
