import { Card } from '@heroui/react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { SignInForm } from '@/components/auth/SignInForm';
import { useAuth } from '@/context/AuthContext';
import { resolveLanding } from '@/lib/landing';
import { ApiError } from '@/lib/http';
import { validateSignIn } from '@/lib/validation/signIn';
import type { FieldErrors, SignInRequest } from '@/types/auth';

const EMPTY: SignInRequest = { email: '', password: '' };

function SignIn() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [values, setValues] = useState<SignInRequest>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<SignInRequest>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onChange = (field: keyof SignInRequest, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (previous[field] === undefined) {
        return previous;
      }
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setServerError(null);
  };

  const onSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    const validation = validateSignIn(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await signIn(values);
      navigate(resolveLanding(session), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
        setServerError('El correo o la contraseña no son correctos.');
      } else {
        setServerError('No se pudo iniciar sesión. Intentá de nuevo.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12 sm:py-16">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Iniciar sesión</Card.Title>
          <Card.Description>
            Ingresá con tu correo y contraseña.
          </Card.Description>
        </Card.Header>
        <Card.Content>
          <SignInForm
            values={values}
            errors={errors}
            serverError={serverError}
            isSubmitting={isSubmitting}
            onChange={onChange}
            onSubmit={onSubmit}
          />
          <p className="mt-4 text-center text-sm text-gray-500">
            ¿No tenés cuenta?{' '}
            <Link className="text-primary" to="/auth/sign-up">
              Crear una cuenta
            </Link>
          </p>
        </Card.Content>
      </Card>
    </div>
  );
}

export default SignIn;
