import { Button, Card } from '@heroui/react';
import { useNavigate } from 'react-router';

function SignIn() {
  const navigate = useNavigate();

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Iniciar sesión</Card.Title>
          <Card.Description>Disponible próximamente.</Card.Description>
        </Card.Header>
        <Card.Content>
          <Button
            variant="primary"
            className="w-full"
            onPress={() => navigate('/auth/sign-up')}
          >
            Crear una cuenta
          </Button>
        </Card.Content>
      </Card>
    </main>
  );
}

export default SignIn;
