import { Button, Card, Input } from '@heroui/react';
import { useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import type { CambiarPasswordRequest } from '@/types/auth';

type Values = {
  passwordActual: string;
  passwordNuevo: string;
  passwordConfirmacion: string;
};

type Props = {
  /** Muestra el requisito de `must_change_password` con mas enfasis. */
  esObligatorio?: boolean;
  isSubmitting?: boolean;
  /** Errores del server mapeados por campo. */
  errores?: Record<string, string>;
  onSubmit: (payload: CambiarPasswordRequest) => void;
};

const MINIMO = 8;

const VACIO: Values = {
  passwordActual: '',
  passwordNuevo: '',
  passwordConfirmacion: '',
};

export function PasswordForm({
  esObligatorio = false,
  isSubmitting = false,
  errores = {},
  onSubmit,
}: Props) {
  const [values, setValues] = useState<Values>(VACIO);
  const [locales, setLocales] = useState<Record<string, string>>({});

  // Primero el error local, si no el del server.
  const error = (campo: string): string | undefined =>
    locales[campo] ?? errores[campo];

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setLocales((prev) => {
      if (!prev[campo]) return prev;
      const siguiente = { ...prev };
      delete siguiente[campo];
      return siguiente;
    });
  };

  function validar(): Record<string, string> {
    const found: Record<string, string> = {};

    if (!values.passwordActual) {
      found.passwordActual = 'Ingresá tu contraseña actual.';
    }
    if (values.passwordNuevo.length < MINIMO) {
      found.passwordNuevo = `Mínimo ${MINIMO} caracteres.`;
    }
    if (values.passwordNuevo !== values.passwordConfirmacion) {
      found.passwordConfirmacion = 'Las contraseñas no coinciden.';
    }
    return found;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const found = validar();
    setLocales(found);
    if (Object.keys(found).length > 0) return;

    onSubmit({
      passwordActual: values.passwordActual,
      passwordNuevo: values.passwordNuevo,
      passwordConfirmacion: values.passwordConfirmacion,
    });
    // Se limpia siempre: la clave nueva nunca queda escrita en el formulario.
    setValues(VACIO);
  }

  return (
    <Card>
      <Card.Header>
        <Card.Title>Contraseña</Card.Title>
        <Card.Description>
          {esObligatorio
            ? 'Es obligatorio cambiar la contraseña que definió quien te dio de alta.'
            : 'Elegí una contraseña nueva para entrar a Curita.'}
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <FormField
            name="passwordActual-seguridad"
            label="Contraseña actual"
            isRequired
            errorMessage={error('passwordActual')}
          >
            <Input
              type="password"
              value={values.passwordActual}
              onChange={(evento) => set('passwordActual', evento.target.value)}
            />
          </FormField>

          <FormField
            name="passwordNuevo"
            label="Contraseña nueva"
            isRequired
            errorMessage={error('passwordNuevo')}
            description={`Mínimo ${MINIMO} caracteres.`}
          >
            <Input
              type="password"
              value={values.passwordNuevo}
              onChange={(evento) => set('passwordNuevo', evento.target.value)}
            />
          </FormField>

          <FormField
            name="passwordConfirmacion"
            label="Confirmar contraseña nueva"
            isRequired
            errorMessage={error('passwordConfirmacion')}
          >
            <Input
              type="password"
              value={values.passwordConfirmacion}
              onChange={(evento) =>
                set('passwordConfirmacion', evento.target.value)
              }
            />
          </FormField>

          <Button type="submit" variant="primary" isDisabled={isSubmitting}>
            {isSubmitting ? 'Cambiando…' : 'Cambiar contraseña'}
          </Button>
        </form>
      </Card.Content>
    </Card>
  );
}
