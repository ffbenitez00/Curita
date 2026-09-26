import { Input, Label, TextField } from '@heroui/react';

import { PasswordField } from '@/components/auth/PasswordField';
import type { AccessData, FieldErrors } from '@/types/auth';

type Props = {
  values: AccessData;
  errors: FieldErrors<AccessData>;
  onChange: (field: keyof AccessData, value: string) => void;
};

function ErrorText({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  );
}

export function AccessDataStep({ values, errors, onChange }: Props) {
  return (
    <div className="space-y-4">
      <TextField isRequired isInvalid={Boolean(errors.email)}>
        <Label>Correo electrónico</Label>
        <Input
          type="email"
          value={values.email}
          placeholder="tu@email.com"
          onChange={(event) => onChange('email', event.target.value)}
        />
        <ErrorText message={errors.email} />
      </TextField>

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
    </div>
  );
}
