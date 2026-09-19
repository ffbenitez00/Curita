import { Button } from '@heroui/react';
import { useNavigate } from 'react-router';

function NotFound() {
  const navigate = useNavigate();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="text-gray-500">La página que buscás no existe.</p>
      <Button variant="primary" onPress={() => navigate('/')}>
        Volver al inicio
      </Button>
    </main>
  );
}

export default NotFound;
