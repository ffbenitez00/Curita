import { useMutation } from '@tanstack/react-query';
import { Button, Card } from '@heroui/react';
import { useNavigate } from 'react-router';

import { CodeBlock } from '@/components/CodeBlock';
import { ping } from '@/lib/api';

function Home() {
  const navigate = useNavigate();
  const { data, error, isPending, mutate } = useMutation({ mutationFn: ping });

  const response = JSON.stringify(
    error ? { error: error.message } : (data?.body ?? {}),
    null,
    2,
  );

  const label = data ? `GET /api/ping · ${data.status} OK` : 'GET /api/ping';

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Curita</Card.Title>
          <Card.Description>
            React + Vite + HeroUI + Tailwind CSS v4
          </Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4">
          <Button
            variant="primary"
            className="w-full"
            isDisabled={isPending}
            onPress={() => mutate()}
          >
            {isPending ? 'Consultando…' : 'Consultar /ping'}
          </Button>
          <CodeBlock>
            <CodeBlock.Header>
              <span>{label}</span>
              <CodeBlock.CopyButton code={response} />
            </CodeBlock.Header>
            <CodeBlock.Code code={response} language="json" />
          </CodeBlock>
          <Button
            variant="ghost"
            className="w-full"
            onPress={() => navigate('/auth/sign-up')}
          >
            Crear una cuenta
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            onPress={() => navigate('/auth/sign-in')}
          >
            Iniciar sesión
          </Button>
        </Card.Content>
      </Card>
    </main>
  );
}

export default Home;
