import { View } from 'react-native';

import { LabeledInput } from '@/components/auth/LabeledInput';
import { PasswordField } from '@/components/auth/PasswordField';
import type { AccessData, FieldErrors } from '@/types/auth';

type Props = {
  values: AccessData;
  errors: FieldErrors<AccessData>;
  onChange: (field: keyof AccessData, value: string) => void;
};

export function AccessDataStep({ values, errors, onChange }: Props) {
  return (
    <View className="gap-4">
      <LabeledInput
        label="Correo electrónico"
        value={values.email}
        placeholder="tu@email.com"
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        onChange={(value) => onChange('email', value)}
      />

      <PasswordField
        label="Contraseña"
        description="Mínimo 8 caracteres."
        value={values.password}
        error={errors.password}
        onChange={(value) => onChange('password', value)}
      />

      <PasswordField
        label="Confirmar contraseña"
        value={values.passwordConfirmation}
        error={errors.passwordConfirmation}
        onChange={(value) => onChange('passwordConfirmation', value)}
      />
    </View>
  );
}
