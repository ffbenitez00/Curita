import { Button, Input, Label, Spinner, TextField } from '@heroui/react';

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
    <form
      className="space-y-4"
      // `noValidate`: la validacion la hace `validateSignIn` en la pagina; sin
      // esto el navegador bloquea el submit y esos mensajes nunca aparecen.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {serverError ? (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-600"
        >
          {serverError}
        </p>
      ) : null}

      <TextField isRequired isInvalid={Boolean(errors.email)}>
        <Label>Correo electrónico</Label>
        <Input
          type="email"
          value={values.email}
          placeholder="tu@email.com"
          onChange={(event) => onChange('email', event.target.value)}
        />
        {errors.email ? (
          <p role="alert" className="text-sm text-danger">
            {errors.email}
          </p>
        ) : null}
      </TextField>

      <PasswordField
        label="Contraseña"
        value={values.password}
        error={errors.password}
        onChange={(value) => onChange('password', value)}
      />

      <Button
        type="submit"
        variant="primary"
        className="w-full"
        isDisabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <Spinner size="sm" color="current" />
            Ingresando…
          </>
        ) : (
          'Iniciar sesión'
        )}
      </Button>
    </form>
  );
}
