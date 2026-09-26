import { Button, Card, Spinner } from 'heroui-native';
import { useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { AccessDataStep } from '@/components/auth/AccessDataStep';
import { ConfirmationStep } from '@/components/auth/ConfirmationStep';
import { PersonalDataStep } from '@/components/auth/PersonalDataStep';
import { SignUpStepper } from '@/components/auth/SignUpStepper';
import { StyledSafeAreaView } from '@/components/StyledSafeAreaView';
import { SignUpProvider, useSignUpContext } from '@/context/SignUpContext';

const PASOS = ['Datos personales', 'Datos de acceso', 'Confirmación'] as const;

function SignUpContent() {
  const router = useRouter();
  const {
    step,
    personal,
    access,
    personalErrors,
    accessErrors,
    serverError,
    isSubmitting,
    isChecking,
    setPersonalField,
    setAccessField,
    goNext,
    goBack,
    confirm,
  } = useSignUpContext();

  if (step === 3) {
    return (
      <StyledSafeAreaView className="flex-1 bg-background">
        <View className="flex-1 justify-center px-6">
          <Card className="gap-4">
            <Card.Header>
              <Card.Title>¡Registro exitoso!</Card.Title>
              <Card.Description>Tu cuenta fue creada correctamente.</Card.Description>
            </Card.Header>
            <Card.Body>
              <Button variant="primary" onPress={() => router.replace('/auth/sign-in')}>
                <Button.Label>Ir a iniciar sesión</Button.Label>
              </Button>
            </Card.Body>
          </Card>
        </View>
      </StyledSafeAreaView>
    );
  }

  return (
    <StyledSafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            padding: 24,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <Card className="gap-4">
            <Card.Header className="gap-3">
              <Card.Title>Crear cuenta</Card.Title>
              <SignUpStepper steps={PASOS} currentStep={step} />
            </Card.Header>
            <Card.Body className="gap-4">
              {serverError ? (
                <Text className="rounded-md bg-red-50 p-3 text-sm text-red-600">{serverError}</Text>
              ) : null}

              {step === 0 ? (
                <PersonalDataStep
                  values={personal}
                  errors={personalErrors}
                  onChange={setPersonalField}
                />
              ) : null}

              {step === 1 ? (
                <AccessDataStep values={access} errors={accessErrors} onChange={setAccessField} />
              ) : null}

              {step === 2 ? (
                <ConfirmationStep
                  personal={personal}
                  access={access}
                  isSubmitting={isSubmitting}
                  onBack={goBack}
                  onConfirm={confirm}
                />
              ) : null}

              {step < 2 ? (
                <View className="flex-row gap-3">
                  {step > 0 ? (
                    <View className="flex-1">
                      <Button variant="ghost" onPress={goBack}>
                        <Button.Label>Volver</Button.Label>
                      </Button>
                    </View>
                  ) : null}
                  <View className="flex-1">
                    <Button variant="primary" isDisabled={isChecking} onPress={goNext}>
                      {isChecking ? (
                        <>
                          <Spinner size="sm" />
                          <Button.Label>Verificando…</Button.Label>
                        </>
                      ) : (
                        <Button.Label>Continuar</Button.Label>
                      )}
                    </Button>
                  </View>
                </View>
              ) : null}
            </Card.Body>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </StyledSafeAreaView>
  );
}

export default function SignUpScreen() {
  return (
    <SignUpProvider>
      <SignUpContent />
    </SignUpProvider>
  );
}
