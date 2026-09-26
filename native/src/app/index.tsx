import { useMutation } from '@tanstack/react-query';
import { Button, Card } from 'heroui-native';
import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';
import { ping } from '@/lib/api';

export default function HomeScreen() {
  const router = useRouter();
  const { data, error, isPending, mutate } = useMutation({ mutationFn: ping });

  const response = JSON.stringify(error ? { error: error.message } : (data?.body ?? {}), null, 2);

  const label = data ? `GET /ping · ${data.status} OK` : 'GET /ping';

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <View className="gap-4">
          <Card className="w-full gap-4">
            <Card.Header>
              <Card.Title>Curita</Card.Title>
              <Card.Description>Creá tu cuenta para empezar a usar la app.</Card.Description>
            </Card.Header>
            <Card.Body className="gap-3">
              <Button variant="primary" onPress={() => router.push('/auth/sign-up')}>
                <Button.Label>Crear cuenta</Button.Label>
              </Button>
              <Button variant="secondary" onPress={() => router.push('/auth/sign-in')}>
                <Button.Label>Iniciar sesión</Button.Label>
              </Button>
            </Card.Body>
          </Card>

          <Card className="w-full gap-4">
            <Card.Header>
              <Card.Title>Estado de la API</Card.Title>
              <Card.Description>
                Expo + React Native + HeroUI Native + Tailwind CSS v4
              </Card.Description>
            </Card.Header>
            <Card.Body className="gap-4">
              <Button isDisabled={isPending} onPress={() => mutate()}>
                {isPending ? 'Consultando…' : 'Consultar /ping'}
              </Button>
              <View className="rounded-xl bg-default p-3">
                <Text className="mb-2 text-xs text-muted">{label}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Text className="text-xs text-foreground" style={{ fontFamily: 'monospace' }}>
                    {response}
                  </Text>
                </ScrollView>
              </View>
            </Card.Body>
          </Card>
        </View>
      </ScrollView>
    </StyledSafeAreaView>
  );
}
