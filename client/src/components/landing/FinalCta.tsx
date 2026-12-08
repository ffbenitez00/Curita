import { Button, Card } from '@heroui/react';
import { useNavigate } from 'react-router';

import { Container } from '@/components/layout/Container';

export function FinalCta() {
  const navigate = useNavigate();

  return (
    <section className="py-16 sm:py-20 lg:py-24">
      <Container>
        <Card className="overflow-hidden bg-primary-lighter">
          <Card.Content className="flex flex-col items-center gap-6 px-6 py-12 text-center sm:px-12">
            <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-darkest-primary sm:text-4xl">
              Empezá hoy con Curita
            </h2>
            <p className="max-w-xl text-base text-primary-dark/80">
              Creá tu cuenta gratis y descubrí una forma más simple de gestionar
              la salud.
            </p>
            <div className="mt-2 flex flex-row flex-wrap justify-center gap-3">
              <Button
                variant="primary"
                size="lg"
                onPress={() => navigate('/auth/sign-up')}
              >
                Crear cuenta
              </Button>
              <Button
                variant="outline"
                size="lg"
                onPress={() => navigate('/auth/sign-in')}
              >
                Iniciar sesión
              </Button>
            </div>
          </Card.Content>
        </Card>
      </Container>
    </section>
  );
}
