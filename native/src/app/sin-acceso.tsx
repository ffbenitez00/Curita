import { Button, Card } from 'heroui-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';

export default function SinAccesoScreen() {
  const router = useRouter();

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center px-6">
        <Card className="gap-4">
          <Card.Header>
            <Card.Title>Sin acceso</Card.Title>
            <Card.Description>Esta app es solo para pacientes.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Button variant="primary" onPress={() => router.replace('/auth/sign-in')}>
              <Button.Label>Volver a iniciar sesión</Button.Label>
            </Button>
          </Card.Body>
        </Card>
      </View>
    </StyledSafeAreaView>
  );
}
