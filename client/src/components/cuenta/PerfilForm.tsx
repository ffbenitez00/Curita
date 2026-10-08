import { Button, Card, Input } from '@heroui/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import type { ActualizarPerfilRequest } from '@/types/auth';

type Values = {
  email: string;
  telefono: string;
  passwordActual: string;
};

type Props = {
  /** Datos iniciales tomados de la sesion. */
  emailInicial?: string | null;
  telefonoInicial?: string;
  isSubmitting?: boolean;
  /** Errores del server mapeados por campo. */
  errores?: Record<string, string>;
  onSubmit: (payload: ActualizarPerfilRequest) => void;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function iniciales(props: {
  emailInicial?: string | null;
  telefonoInicial?: string;
}): Values {
  return {
    email: props.emailInicial ?? '',
    telefono: props.telefonoInicial ?? '',
    passwordActual: '',
  };
}

export function PerfilForm({
  emailInicial = null,
  telefonoInicial = '',
  isSubmitting = false,
  errores = {},
  onSubmit,
}: Props) {
  const [values, setValues] = useState<Values>(() =>
    iniciales({ emailInicial, telefonoInicial }),
  );
  const [locales, setLocales] = useState<Record<string, string>>({});

  // La sesion manda el email: si cambia (guardado o refresher), el campo se
  // actualiza, pero no pisa lo que el usuario esta escribiendo.
  const emailPrevio = useRef(emailInicial);
  useEffect(() => {
    if (emailPrevio.current === emailInicial) return;
    emailPrevio.current = emailInicial;
    setValues((prev) => ({ ...prev, email: emailInicial ?? '' }));
  }, [emailInicial]);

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
    const email = values.email.trim();

    if (!values.passwordActual) {
      found.passwordActual = 'Ingresá tu contraseña actual.';
    }
    if (email && !EMAIL_RE.test(email)) {
      found.email = 'Email inválido.';
    }
    if (values.telefono.length > 20) {
      found.telefono = 'Máximo 20 caracteres.';
    }
    return found;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const found = validar();
    setLocales(found);
    if (Object.keys(found).length > 0) return;

    const email = values.email.trim();
    onSubmit({
      passwordActual: values.passwordActual,
      email: email.length > 0 ? email : undefined,
      telefono: values.telefono.trim() || undefined,
    });
    setValues((prev) => ({ ...prev, passwordActual: '' }));
  }

  return (
    <Card>
      <Card.Header>
        <Card.Title>Perfil</Card.Title>
        <Card.Description>
          Tu email y tu teléfono. Para confirmar los cambios necesitás tu
          contraseña actual.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <FormField
            name="email"
            label="Email"
            errorMessage={error('email')}
            description="Es el correo con el que iniciás sesión."
          >
            <Input
              type="email"
              value={values.email}
              onChange={(evento) => set('email', evento.target.value)}
            />
          </FormField>

          <FormField
            name="telefono"
            label="Teléfono"
            errorMessage={error('telefono')}
          >
            <Input
              type="tel"
              value={values.telefono}
              onChange={(evento) => set('telefono', evento.target.value)}
            />
          </FormField>

          <FormField
            name="passwordActual-perfil"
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

          <Button type="submit" variant="primary" isDisabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : 'Guardar perfil'}
          </Button>
        </form>
      </Card.Content>
    </Card>
  );
}
