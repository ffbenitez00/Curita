import { useMutation } from '@tanstack/react-query';
import { Button, Card } from 'heroui-native';
import { ScrollView, Text, View } from 'react-native';

import { ping } from '@/lib/api';

export default function HomeScreen() {
  const { data, error, isPending, mutate } = useMutation({ mutationFn: ping });

  const response = JSON.stringify(error ? { error: error.message } : (data?.body ?? {}), null, 2);

  const label = data ? `GET /ping · ${data.status} OK` : 'GET /ping';

  return (
    <View className="flex-1 justify-center bg-background px-6">
      <Card className="w-full gap-4">
        <Card.Header>
          <Card.Title>Curita</Card.Title>
          <Card.Description>Expo + React Native + HeroUI Native + Tailwind CSS v4</Card.Description>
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
  );
}
