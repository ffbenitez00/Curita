import { Button, Spinner } from 'heroui-native';
import { Text, View } from 'react-native';

import { LabeledInput } from '@/components/auth/LabeledInput';
import { PasswordField } from '@/components/auth/PasswordField';
import type { FieldErrors, SignInRequest } from '@/types/auth';

type Props = {
  values: SignInRequest;
  errors: FieldErrors<SignInRequest>;
  serverError: string | null;
  isSubmitting: boolean;
  onChange: (field: keyof SignInRequest, value: string) => void;
  onSubmit: () => void;
};

export function SignInForm({
  values,
  errors,
  serverError,
  isSubmitting,
  onChange,
  onSubmit,
}: Props) {
  return (
    <View className="gap-4">
      {serverError ? (
        <Text className="rounded-md bg-red-50 p-3 text-sm text-red-600">{serverError}</Text>
      ) : null}

      <LabeledInput
        label="Correo electrónico"
        value={values.email}
        error={errors.email}
        placeholder="tu@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        onChange={(value) => onChange('email', value)}
      />

      <PasswordField
        label="Contraseña"
        value={values.password}
        error={errors.password}
        onChange={(value) => onChange('password', value)}
      />

      <Button variant="primary" isDisabled={isSubmitting} onPress={onSubmit}>
        {isSubmitting ? (
          <>
            <Spinner size="sm" />
            <Button.Label>Ingresando…</Button.Label>
          </>
        ) : (
          <Button.Label>Iniciar sesión</Button.Label>
        )}
      </Button>
    </View>
  );
}
