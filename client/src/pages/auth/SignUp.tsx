import { Button, Card, Spinner } from '@heroui/react';
import { useNavigate } from 'react-router';

import { AccessDataStep } from '@/components/auth/AccessDataStep';
import { ConfirmationStep } from '@/components/auth/ConfirmationStep';
import { PersonalDataStep } from '@/components/auth/PersonalDataStep';
import { SignUpStepper } from '@/components/auth/SignUpStepper';
import { SignUpProvider, useSignUpContext } from '@/context/SignUpContext';

const PASOS = ['Datos personales', 'Datos de acceso', 'Confirmación'] as const;

function SignUpContent() {
  const navigate = useNavigate();
  const {
    step,
    direction,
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

  const stepAnimationClass =
    direction === 1 ? 'signup-step-forward' : 'signup-step-back';

  if (step === 3) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4 py-12 sm:py-16">
        <Card className={`w-full max-w-md ${stepAnimationClass}`}>
          <Card.Header>
            <Card.Title>¡Registro exitoso!</Card.Title>
            <Card.Description>
              Tu cuenta fue creada correctamente.
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <Button
              variant="primary"
              className="w-full"
              onPress={() => navigate('/auth/sign-in')}
            >
              Ir a iniciar sesión
            </Button>
          </Card.Content>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12 sm:py-16">
      <Card className="w-full max-w-lg">
        <Card.Header className="gap-2">
          <Card.Title>Crear cuenta</Card.Title>
          <SignUpStepper steps={PASOS} currentStep={step} />
        </Card.Header>
        <Card.Content className="mt-6">
          <div key={step} className={stepAnimationClass}>
            <div className="space-y-4">
              {serverError ? (
                <p
                  role="alert"
                  className="rounded-md bg-red-50 p-3 text-sm text-red-600"
                >
                  {serverError}
                </p>
              ) : null}

              {step === 0 ? (
                <PersonalDataStep
                  values={personal}
                  errors={personalErrors}
                  onChange={setPersonalField}
                />
              ) : null}

              {step === 1 ? (
                <AccessDataStep
                  values={access}
                  errors={accessErrors}
                  onChange={setAccessField}
                />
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
                <div className="flex gap-3">
                  {step > 0 ? (
                    <Button variant="ghost" className="w-full" onPress={goBack}>
                      Volver
                    </Button>
                  ) : null}
                  <Button
                    variant="primary"
                    className="w-full"
                    isDisabled={isChecking}
                    onPress={goNext}
                  >
                    {isChecking ? (
                      <>
                        <Spinner size="sm" color="current" />
                        Verificando…
                      </>
                    ) : (
                      'Continuar'
                    )}
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </Card.Content>
      </Card>
    </div>
  );
}

function SignUp() {
  return (
    <SignUpProvider>
      <SignUpContent />
    </SignUpProvider>
  );
}

export default SignUp;
