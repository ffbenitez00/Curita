import { Description, Input, Label, TextField } from '@heroui/react';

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

      <TextField isRequired isInvalid={Boolean(errors.password)}>
        <Label>Contraseña</Label>
        <Input
          type="password"
          value={values.password}
          onChange={(event) => onChange('password', event.target.value)}
        />
        <Description>Mínimo 8 caracteres.</Description>
        <ErrorText message={errors.password} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.passwordConfirmation)}>
        <Label>Confirmar contraseña</Label>
        <Input
          type="password"
          value={values.passwordConfirmation}
          onChange={(event) =>
            onChange('passwordConfirmation', event.target.value)
          }
        />
        <ErrorText message={errors.passwordConfirmation} />
      </TextField>
    </div>
  );
}
