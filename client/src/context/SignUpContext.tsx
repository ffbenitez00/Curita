import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useAuth } from '@/context/AuthContext';
import { useCheckAvailability } from '@/hooks/useCheckAvailability';
import { useSignUp } from '@/hooks/useSignUp';
import { ApiError } from '@/lib/http';
import { agregarPaciente } from '@/services/auth.service';
import {
  validateAccessData,
  validatePersonalData,
} from '@/lib/validation/signUp';
import type {
  AccessData,
  AvailabilityResponse,
  FieldErrors,
  PersonalData,
  Sexo,
  SignUpRequest,
} from '@/types/auth';

const SUCCESS_STEP = 4;

const DOCUMENTO_FIELD: ReadonlySet<keyof PersonalData> = new Set([
  'numeroDocumento',
]);

type CuentaExistente = {
  numeroDocumento: string;
  puedeAgregarPaciente: boolean;
  yaEsPaciente: boolean;
};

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
  /** Verificación disparada por el botón Continuar (bloquea solo ese botón). */
  isAdvancing: boolean;
  /** Aviso del onboarding: ficha detectada o datos precargados. */
  onboardingNotice: string | null;
  cuentaExistente: CuentaExistente | null;
  isAgregandoPaciente: boolean;
  setPersonalField: (field: keyof PersonalData, value: string) => void;
  setAccessField: (field: keyof AccessData, value: string) => void;
  /** Verifica el DNI (y la fecha, si está) al salir del campo. */
  onDocumentoBlur: () => void;
  goNext: () => void;
  goBack: () => void;
  goToStep: (step: number) => void;
  confirm: () => void;
  agregarRolPaciente: () => void;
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
  const { session, refreshSession } = useAuth();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [personal, setPersonal] = useState<PersonalData>(EMPTY_PERSONAL);
  const [access, setAccess] = useState<AccessData>(EMPTY_ACCESS);
  const [personalErrors, setPersonalErrors] = useState<
    FieldErrors<PersonalData>
  >({});
  const [accessErrors, setAccessErrors] = useState<FieldErrors<AccessData>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [onboardingNotice, setOnboardingNotice] = useState<string | null>(null);
  const [cuentaExistente, setCuentaExistente] =
    useState<CuentaExistente | null>(null);
  const [isAgregandoPaciente, setIsAgregandoPaciente] = useState(false);

  const mutation = useSignUp();
  const availability = useCheckAvailability();

  /**
   * Aplica la respuesta de disponibilidad del documento: marca la cuenta
   * existente, precarga la ficha ya verificada o deja la pista para pedir la
   * fecha de nacimiento en el paso de datos personales. Devuelve `false`
   * cuando hay una cuenta y el flujo no debe avanzar.
   */
  const aplicarResultadoDocumento = useCallback(
    (resultado: AvailabilityResponse, numeroDocumento: string): boolean => {
      const registrado =
        resultado.estadoDocumento === 'registrado' ||
        (resultado.estadoDocumento === undefined &&
          resultado.numeroDocumentoDisponible === false);

      if (registrado) {
        setOnboardingNotice(null);
        const yaEsPaciente = Boolean(resultado.tieneRolPaciente);
        const sesionCoincide =
          session?.persona.numeroDocumento === Number(numeroDocumento);
        setCuentaExistente({
          numeroDocumento,
          yaEsPaciente,
          puedeAgregarPaciente: !yaEsPaciente && sesionCoincide,
        });
        setPersonalErrors((previous) => {
          const next = { ...previous };
          delete next.numeroDocumento;
          return next;
        });
        return false;
      }

      setCuentaExistente(null);

      if (resultado.estadoDocumento !== 'registrable') {
        setOnboardingNotice(null);
        return true;
      }

      setPersonalErrors((previous) => {
        const next = { ...previous };
        delete next.numeroDocumento;
        return next;
      });

      const prefill = resultado.prefill;
      if (prefill) {
        setPersonal((previous) => ({
          ...previous,
          nombre: prefill.nombre,
          apellido: prefill.apellido,
          fechaNacimiento: prefill.fechaNacimiento ?? previous.fechaNacimiento,
          sexo: prefill.sexo,
          telefono: prefill.telefono ?? previous.telefono,
          domicilio: prefill.domicilio ?? previous.domicilio,
        }));
        if (prefill.email) {
          setAccess((previous) => ({ ...previous, email: prefill.email! }));
        }
        setOnboardingNotice(
          'Precargamos los datos de tu ficha. Revisalos y completá lo que falte.',
        );
        return true;
      }

      // Ficha sin fecha cargada: no hay nada que verificar, así que no se pide
      // una fecha que el servidor no podría comparar.
      if (resultado.verificable === false) {
        setOnboardingNotice(
          'Encontramos una ficha a tu nombre, pero no tiene fecha de nacimiento registrada. Completá tus datos manualmente.',
        );
        return true;
      }

      const pista = resultado.prefillMascarado;
      setOnboardingNotice(
        pista
          ? `Encontramos una ficha a nombre de ${pista.nombre} ${pista.apellido}. Completá tu fecha de nacimiento para precargar tus datos.`
          : 'Encontramos una ficha a tu nombre. Completá tu fecha de nacimiento para precargar tus datos.',
      );
      return true;
    },
    [session],
  );

  const verificarFicha = useCallback(
    async (numeroDocumento: string, fechaNacimiento?: string) => {
      if (!/^\d{8}$/.test(numeroDocumento)) {
        return;
      }

      try {
        const resultado = await availability.mutateAsync({
          numeroDocumento,
          fechaNacimiento: fechaNacimiento || undefined,
        });
        aplicarResultadoDocumento(resultado, numeroDocumento);
      } catch {
        // El chequeo definitivo de "Continuar" vuelve a intentar y muestra el
        // error; acá no bloqueamos la escritura.
      }
    },
    [availability, aplicarResultadoDocumento],
  );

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

      if (field === 'numeroDocumento') {
        setOnboardingNotice(null);
        setCuentaExistente(null);
      }

      // La fecha completa dispara la verificación que precarga la ficha.
      if (field === 'fechaNacimiento' && value.length === 10) {
        void verificarFicha(personal.numeroDocumento, value);
      }
    },
    [personal.numeroDocumento, verificarFicha],
  );

  const onDocumentoBlur = useCallback(() => {
    void verificarFicha(
      personal.numeroDocumento,
      personal.fechaNacimiento || undefined,
    );
  }, [personal.numeroDocumento, personal.fechaNacimiento, verificarFicha]);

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

  const advanceFromDocument = useCallback(async () => {
    if (cuentaExistente) {
      return;
    }

    setServerError(null);
    const errors = validatePersonalData(personal);
    const documentErrors: FieldErrors<PersonalData> = {};
    for (const field of DOCUMENTO_FIELD) {
      if (errors[field] !== undefined) {
        documentErrors[field] = errors[field];
      }
    }
    setPersonalErrors(documentErrors);
    if (Object.keys(documentErrors).length > 0) {
      return;
    }

    // La verificación en segundo plano del `blur` no bloquea este botón: el
    // usuario puede avanzar igual y, si hay ficha, el paso siguiente muestra
    // el campo de fecha para validarla.
    setIsAdvancing(true);
    try {
      const resultado = await availability.mutateAsync({
        numeroDocumento: personal.numeroDocumento,
      });

      if (aplicarResultadoDocumento(resultado, personal.numeroDocumento)) {
        setDirection(1);
        setStep(1);
      }
    } catch {
      setServerError(
        'No se pudo verificar el número de documento. Intentá de nuevo.',
      );
    } finally {
      setIsAdvancing(false);
    }
  }, [personal, availability, aplicarResultadoDocumento, cuentaExistente]);

  const advanceFromPersonal = useCallback(async () => {
    if (cuentaExistente) {
      return;
    }

    setServerError(null);
    const errors = validatePersonalData(personal);
    setPersonalErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsAdvancing(true);
    try {
      const resultado = await availability.mutateAsync({
        numeroDocumento: personal.numeroDocumento,
        fechaNacimiento: personal.fechaNacimiento,
      });

      // Ficha de recepción: si tiene fecha, sólo se avanza cuando coincide.
      if (
        resultado.estadoDocumento === 'registrable' &&
        resultado.verificable &&
        !resultado.prefill
      ) {
        setPersonalErrors({
          fechaNacimiento:
            'La fecha de nacimiento no coincide con la ficha registrada.',
        });
        return;
      }

      setDirection(1);
      setStep(2);
    } catch {
      setServerError(
        'No se pudo verificar tus datos personales. Intentá de nuevo.',
      );
    } finally {
      setIsAdvancing(false);
    }
  }, [personal, availability, cuentaExistente]);

  const advanceFromAccess = useCallback(async () => {
    setServerError(null);
    const errors = validateAccessData(access);
    setAccessErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsAdvancing(true);
    try {
      const resultado = await availability.mutateAsync({
        email: access.email,
        numeroDocumento: personal.numeroDocumento,
      });

      const bloqueado =
        resultado.estadoEmail === 'registrado' ||
        (resultado.estadoEmail === undefined &&
          resultado.emailDisponible === false);

      if (bloqueado) {
        setAccessErrors({
          email: 'Ese correo electrónico ya está registrado.',
        });
        return;
      }
      setDirection(1);
      setStep(3);
    } catch {
      setServerError(
        'No se pudo verificar el correo electrónico. Intentá de nuevo.',
      );
    } finally {
      setIsAdvancing(false);
    }
  }, [access, personal.numeroDocumento, availability]);

  const goNext = useCallback(() => {
    if (step === 0) {
      void advanceFromDocument();
    } else if (step === 1) {
      void advanceFromPersonal();
    } else if (step === 2) {
      void advanceFromAccess();
    }
  }, [step, advanceFromDocument, advanceFromPersonal, advanceFromAccess]);

  const goBack = useCallback(() => {
    setDirection(-1);
    setStep((current) => Math.max(0, current - 1));
  }, []);

  const goToStep = useCallback((target: number) => {
    setDirection(-1);
    setStep((current) => Math.min(target, current));
  }, []);

  const agregarRolPaciente = useCallback(() => {
    if (!cuentaExistente?.puedeAgregarPaciente) {
      return;
    }

    setIsAgregandoPaciente(true);
    setServerError(null);
    void agregarPaciente(cuentaExistente.numeroDocumento)
      .then(async () => {
        await refreshSession();
        setDirection(1);
        setStep(SUCCESS_STEP);
      })
      .catch((error: unknown) => {
        setServerError(
          error instanceof ApiError
            ? error.message
            : 'No se pudo agregar el rol de paciente. Intentá de nuevo.',
        );
      })
      .finally(() => setIsAgregandoPaciente(false));
  }, [cuentaExistente, refreshSession]);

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
          setStep(
            Object.keys(nextPersonal).every((field) =>
              DOCUMENTO_FIELD.has(field as keyof PersonalData),
            )
              ? 0
              : 1,
          );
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
      isAdvancing,
      onboardingNotice,
      cuentaExistente,
      isAgregandoPaciente,
      setPersonalField,
      setAccessField,
      onDocumentoBlur,
      goNext,
      goBack,
      goToStep,
      confirm,
      agregarRolPaciente,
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
      isAdvancing,
      onboardingNotice,
      cuentaExistente,
      isAgregandoPaciente,
      setPersonalField,
      setAccessField,
      onDocumentoBlur,
      goNext,
      goBack,
      goToStep,
      confirm,
      agregarRolPaciente,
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
