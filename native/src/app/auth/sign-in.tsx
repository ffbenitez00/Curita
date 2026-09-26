import { Button, Card } from 'heroui-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';

export default function SignInScreen() {
  const router = useRouter();

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center px-6">
        <Card className="gap-4">
          <Card.Header>
            <Card.Title>Iniciar sesión</Card.Title>
            <Card.Description>
              Próximamente vas a poder ingresar con tu correo y contraseña.
            </Card.Description>
          </Card.Header>
          <Card.Body>
            <Button variant="secondary" onPress={() => router.replace('/')}>
              <Button.Label>Volver al inicio</Button.Label>
            </Button>
          </Card.Body>
        </Card>
      </View>
    </StyledSafeAreaView>
  );
}
