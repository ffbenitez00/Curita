import { Card } from 'heroui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from 'react-native';

import { SignInForm } from '@/components/auth/SignInForm';
import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/http';
import { resolveLanding } from '@/lib/landing';
import { validateSignIn } from '@/lib/validation/signIn';
import type { FieldErrors, SignInRequest } from '@/types/auth';

const EMPTY: SignInRequest = { email: '', password: '' };

export default function SignInScreen() {
  const router = useRouter();
  const { signIn, signOut } = useAuth();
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
      const landing = resolveLanding(session);
      if (landing === '/sin-acceso') {
        signOut();
      }
      router.replace(landing);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
        setServerError('El correo o la contraseña no son correctos.');
      } else if (error instanceof ApiError && error.code === 'NETWORK_ERROR') {
        setServerError('No se pudo conectar con el servidor. Verificá tu conexión.');
      } else {
        setServerError('No se pudo iniciar sesión. Intentá de nuevo.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <Card className="gap-4">
            <Card.Header>
              <Card.Title>Iniciar sesión</Card.Title>
              <Card.Description>Ingresá con tu correo y contraseña.</Card.Description>
            </Card.Header>
            <Card.Body className="gap-4">
              <SignInForm
                values={values}
                errors={errors}
                serverError={serverError}
                isSubmitting={isSubmitting}
                onChange={onChange}
                onSubmit={onSubmit}
              />
              <Pressable
                className="flex-row justify-center"
                onPress={() => router.push('/auth/sign-up')}
              >
                <Text className="text-sm text-muted">¿No tenés cuenta? </Text>
                <Text className="text-sm font-semibold text-primary-dark">Crear una cuenta</Text>
              </Pressable>
            </Card.Body>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </StyledSafeAreaView>
  );
}
