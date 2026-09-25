import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useCheckAvailability } from '@/hooks/useCheckAvailability';
import { useSignUp } from '@/hooks/useSignUp';
import { ApiError } from '@/lib/http';
import {
  validateAccessData,
  validatePersonalData,
} from '@/lib/validation/signUp';
import type {
  AccessData,
  FieldErrors,
  PersonalData,
  Sexo,
  SignUpRequest,
} from '@/types/auth';

const SUCCESS_STEP = 3;

type SignUpContextValue = {
  step: number;
  direction: 1 | -1;
  personal: PersonalData;
  access: AccessData;
  personalErrors: FieldErrors<PersonalData>;
  accessErrors: FieldErrors<AccessData>;
  serverError: string | null;
  isSubmitting: boolean;
  isChecking: boolean;
  setPersonalField: (field: keyof PersonalData, value: string) => void;
  setAccessField: (field: keyof AccessData, value: string) => void;
  goNext: () => void;
  goBack: () => void;
  confirm: () => void;
};

const SignUpContext = createContext<SignUpContextValue | null>(null);

const EMPTY_PERSONAL: PersonalData = {
  nombre: '',
  apellido: '',
  numeroDocumento: '',
  fechaNacimiento: '',
  sexo: '',
  telefono: '',
  domicilio: '',
};

const EMPTY_ACCESS: AccessData = {
  email: '',
  password: '',
  passwordConfirmation: '',
};

const PERSONAL_FIELDS = new Set<keyof PersonalData>([
  'nombre',
  'apellido',
  'numeroDocumento',
  'fechaNacimiento',
  'sexo',
  'telefono',
  'domicilio',
]);

export function SignUpProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [personal, setPersonal] = useState<PersonalData>(EMPTY_PERSONAL);
  const [access, setAccess] = useState<AccessData>(EMPTY_ACCESS);
  const [personalErrors, setPersonalErrors] = useState<
    FieldErrors<PersonalData>
  >({});
  const [accessErrors, setAccessErrors] = useState<FieldErrors<AccessData>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const mutation = useSignUp();
  const availability = useCheckAvailability();

  const setPersonalField = useCallback(
    (field: keyof PersonalData, value: string) => {
      setPersonal((previous) => ({ ...previous, [field]: value }));
      setPersonalErrors((previous) => {
        if (previous[field] === undefined) {
          return previous;
        }
        const next = { ...previous };
        delete next[field];
        return next;
      });
      setServerError(null);
    },
    [],
  );

  const setAccessField = useCallback(
    (field: keyof AccessData, value: string) => {
      setAccess((previous) => ({ ...previous, [field]: value }));
      setAccessErrors((previous) => {
        if (previous[field] === undefined) {
          return previous;
        }
        const next = { ...previous };
        delete next[field];
        return next;
      });
      setServerError(null);
    },
    [],
  );

  const advanceFromPersonal = useCallback(async () => {
    setServerError(null);
    const errors = validatePersonalData(personal);
    setPersonalErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    try {
      const { numeroDocumentoDisponible } = await availability.mutateAsync({
        numeroDocumento: personal.numeroDocumento,
      });
      if (numeroDocumentoDisponible === false) {
        setPersonalErrors({
          numeroDocumento:
            'Ya existe una persona registrada con ese número de documento.',
        });
        return;
      }
      setDirection(1);
      setStep(1);
    } catch {
      setServerError(
        'No se pudo verificar el número de documento. Intentá de nuevo.',
      );
    }
  }, [personal, availability]);

  const advanceFromAccess = useCallback(async () => {
    setServerError(null);
    const errors = validateAccessData(access);
    setAccessErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    try {
      const { emailDisponible } = await availability.mutateAsync({
        email: access.email,
      });
      if (emailDisponible === false) {
        setAccessErrors({
          email: 'Ese correo electrónico ya está registrado.',
        });
        return;
      }
      setDirection(1);
      setStep(2);
    } catch {
      setServerError(
        'No se pudo verificar el correo electrónico. Intentá de nuevo.',
      );
    }
  }, [access, availability]);

  const goNext = useCallback(() => {
    if (step === 0) {
      void advanceFromPersonal();
    } else if (step === 1) {
      void advanceFromAccess();
    }
  }, [step, advanceFromPersonal, advanceFromAccess]);

  const goBack = useCallback(() => {
    setDirection(-1);
    setStep((current) => Math.max(0, current - 1));
  }, []);

  const confirm = useCallback(() => {
    setServerError(null);
    const payload: SignUpRequest = {
      ...personal,
      sexo: personal.sexo as Sexo,
      ...access,
    };

    mutation.mutate(payload, {
      onSuccess: () => {
        setDirection(1);
        setStep(SUCCESS_STEP);
      },
      onError: (error) => {
        if (!(error instanceof ApiError)) {
          setServerError('No se pudo completar el registro.');
          return;
        }

        setServerError(error.message);
        const nextPersonal: FieldErrors<PersonalData> = {};
        const nextAccess: FieldErrors<AccessData> = {};

        for (const detail of error.details) {
          const field = detail.field as keyof PersonalData;
          if (PERSONAL_FIELDS.has(field)) {
            nextPersonal[field] = detail.message;
          } else {
            nextAccess[detail.field as keyof AccessData] = detail.message;
          }
        }

        if (Object.keys(nextPersonal).length > 0) {
          setPersonalErrors(nextPersonal);
          setStep(0);
        } else if (Object.keys(nextAccess).length > 0) {
          setAccessErrors(nextAccess);
          setStep(1);
        }
      },
    });
  }, [personal, access, mutation]);

  const value = useMemo<SignUpContextValue>(
    () => ({
      step,
      direction,
      personal,
      access,
      personalErrors,
      accessErrors,
      serverError,
      isSubmitting: mutation.isPending,
      isChecking: availability.isPending,
      setPersonalField,
      setAccessField,
      goNext,
      goBack,
      confirm,
    }),
    [
      step,
      direction,
      personal,
      access,
      personalErrors,
      accessErrors,
      serverError,
      mutation.isPending,
      availability.isPending,
      setPersonalField,
      setAccessField,
      goNext,
      goBack,
      confirm,
    ],
  );

  return (
    <SignUpContext.Provider value={value}>{children}</SignUpContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSignUpContext(): SignUpContextValue {
  const context = useContext(SignUpContext);
  if (!context) {
    throw new Error('useSignUpContext debe usarse dentro de SignUpProvider.');
  }
  return context;
}
