import { Button, Spinner } from 'heroui-native';
import { Text, View } from 'react-native';

import type { AccessData, PersonalData } from '@/types/auth';

type Props = {
  personal: PersonalData;
  access: AccessData;
  isSubmitting: boolean;
  onBack: () => void;
  onConfirm: () => void;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 border-b border-separator py-2">
      <Text className="text-sm text-muted">{label}</Text>
      <Text className="flex-1 text-right text-sm font-medium text-foreground">{value}</Text>
    </View>
  );
}

export function ConfirmationStep({ personal, access, isSubmitting, onBack, onConfirm }: Props) {
  return (
    <View className="gap-4">
      <Text className="text-lg font-semibold text-foreground">Revisá tus datos</Text>
      <View>
        <Row label="Nombre" value={personal.nombre} />
        <Row label="Apellido" value={personal.apellido} />
        <Row label="Número de documento" value={personal.numeroDocumento} />
        <Row label="Fecha de nacimiento" value={personal.fechaNacimiento} />
        <Row label="Sexo" value={personal.sexo} />
        <Row label="Teléfono" value={personal.telefono} />
        <Row label="Domicilio" value={personal.domicilio} />
        <Row label="Correo electrónico" value={access.email} />
      </View>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button variant="ghost" isDisabled={isSubmitting} onPress={onBack}>
            <Button.Label>Volver</Button.Label>
          </Button>
        </View>
        <View className="flex-1">
          <Button variant="primary" isDisabled={isSubmitting} onPress={onConfirm}>
            {isSubmitting ? (
              <>
                <Spinner size="sm" />
                <Button.Label>Registrando…</Button.Label>
              </>
            ) : (
              <Button.Label>Confirmar registro</Button.Label>
            )}
          </Button>
        </View>
      </View>
    </View>
  );
}
