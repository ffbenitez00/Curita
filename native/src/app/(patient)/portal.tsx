import { Button, Card } from 'heroui-native';
import { View } from 'react-native';

import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';
import { useAuth } from '@/context/AuthContext';

export default function PatientPortalScreen() {
  const { session, signOut } = useAuth();
  const nombre = session?.persona.nombre;

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center px-6">
        <Card className="gap-4">
          <Card.Header>
            <Card.Title>Portal del paciente</Card.Title>
            <Card.Description>
              {nombre
                ? `Hola, ${nombre}. Este es tu espacio como paciente.`
                : 'Este es tu espacio como paciente.'}
            </Card.Description>
          </Card.Header>
          <Card.Body>
            <Button variant="secondary" onPress={signOut}>
              <Button.Label>Cerrar sesión</Button.Label>
            </Button>
          </Card.Body>
        </Card>
      </View>
    </StyledSafeAreaView>
  );
}
