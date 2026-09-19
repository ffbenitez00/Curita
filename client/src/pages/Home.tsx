import { Button, Card } from '@heroui/react';

function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <Card.Header>
          <Card.Title>Curita</Card.Title>
          <Card.Description>
            React + Vite + HeroUI + Tailwind CSS v4
          </Card.Description>
        </Card.Header>
        <Card.Content>
          <Button variant="primary" className="w-full">
            My Button
          </Button>
        </Card.Content>
      </Card>
    </main>
  );
}

export default Home;
