import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type { ResetPasswordUsuarioRequest, Usuario } from '@/types/usuario';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  usuario: Usuario | null;
  isSubmitting?: boolean;
  /** Error del server (p. ej. usuario inexistente). */
  errorMessage?: string;
  onSubmit: (payload: ResetPasswordUsuarioRequest) => void;
};

/**
 * Reset por admin: define una contraseña temporal. `must_change_password`
 * queda en true, así que el usuario la cambia en su próximo ingreso.
 */
export function ResetPasswordUsuarioModal({
  isOpen,
  onOpenChange,
  usuario,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [password, setPassword] = useState('');
  const [passwordConfirmacion, setPasswordConfirmacion] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | undefined>();

  if (!usuario) {
    return null;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    if (password.length < 6) {
      setErrorLocal('Mínimo 6 caracteres.');
      return;
    }
    if (password !== passwordConfirmacion) {
      setErrorLocal('Las contraseñas no coinciden.');
      return;
    }

    setErrorLocal(undefined);
    onSubmit({ password, passwordConfirmacion });
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Restablecer contraseña"
      description={`Definí una contraseña temporal para ${usuario.nombre} ${usuario.apellido}.`}
      isLoading={isSubmitting}
      isError={Boolean(errorMessage || errorLocal)}
      errorMessage={errorMessage ?? errorLocal}
      confirmLabel="Restablecer"
      cancelLabel="Cancelar"
      onConfirm={() => formRef.current?.requestSubmit()}
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        <FormField
          name="password"
          label="Contraseña temporal"
          isRequired
          errorMessage={errorLocal}
        >
          <Input
            type="password"
            value={password}
            onChange={(evento) => setPassword(evento.target.value)}
          />
        </FormField>

        <FormField
          name="passwordConfirmacion"
          label="Confirmar contraseña"
          isRequired
        >
          <Input
            type="password"
            value={passwordConfirmacion}
            onChange={(evento) => setPasswordConfirmacion(evento.target.value)}
          />
        </FormField>

        <p className="text-sm text-primary-dark/70">
          El usuario deberá cambiarla en su próximo ingreso.
        </p>
      </form>
    </Modal>
  );
}
