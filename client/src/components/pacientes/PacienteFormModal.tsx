import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { CrearPacienteRequest, Sexo } from '@/types/paciente';

type Values = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  sexo: Sexo | '';
  telefono: string;
  email: string;
  domicilio: string;
  obraSocial: string;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isSubmitting?: boolean;
  /** Error del server (p. ej. 409 documento o email repetidos). */
  errorMessage?: string;
  onSubmit: (payload: CrearPacienteRequest) => void;
};

const FECHA_NACIMIENTO = /^\d{4}-\d{2}-\d{2}$/;

const OPCIONES_SEXO: { value: Sexo; label: string }[] = [
  { value: 'Masculino', label: 'Masculino' },
  { value: 'Femenino', label: 'Femenino' },
  { value: 'Otro', label: 'Otro' },
];

const LIMITES = {
  nombre: 100,
  apellido: 100,
  telefono: 20,
  email: 255,
  domicilio: 255,
  obraSocial: 100,
};

const VALORES_INICIALES: Values = {
  nombre: '',
  apellido: '',
  numeroDocumento: '',
  fechaNacimiento: '',
  sexo: '',
  telefono: '',
  email: '',
  domicilio: '',
  obraSocial: '',
};

export function PacienteFormModal({
  isOpen,
  onOpenChange,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(VALORES_INICIALES);
  const [errores, setErrores] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  function validar(): Values | null {
    const errores_: Partial<Record<keyof Values, string>> = {};

    if (!values.nombre.trim()) {
      errores_.nombre = 'Ingresá el nombre.';
    } else if (values.nombre.trim().length > LIMITES.nombre) {
      errores_.nombre = `Máximo ${LIMITES.nombre} caracteres.`;
    }

    if (!values.apellido.trim()) {
      errores_.apellido = 'Ingresá el apellido.';
    } else if (values.apellido.trim().length > LIMITES.apellido) {
      errores_.apellido = `Máximo ${LIMITES.apellido} caracteres.`;
    }

    const numeroDocumento = Number(values.numeroDocumento);
    if (
      !values.numeroDocumento.trim() ||
      !Number.isInteger(numeroDocumento) ||
      numeroDocumento <= 0
    ) {
      errores_.numeroDocumento = 'Ingresá un documento válido.';
    }

    if (
      values.fechaNacimiento &&
      !FECHA_NACIMIENTO.test(values.fechaNacimiento)
    ) {
      errores_.fechaNacimiento = 'La fecha debe tener formato AAAA-MM-DD.';
    }

    if (!values.sexo) {
      errores_.sexo = 'Seleccioná el sexo.';
    }

    for (const campo of [
      'telefono',
      'email',
      'domicilio',
      'obraSocial',
    ] as const) {
      if (values[campo].length > LIMITES[campo]) {
        errores_[campo] = `Máximo ${LIMITES[campo]} caracteres.`;
      }
    }

    setErrores(errores_);
    if (Object.keys(errores_).length > 0) return null;
    return { ...values, numeroDocumento: String(numeroDocumento) };
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const validos = validar();
    if (!validos) return;

    // `null` deja el campo vacío en el server; un `''` chocaría con el índice
    // único `persona_email_lower_idx` entre pacientes sin email.
    const payload: CrearPacienteRequest = {
      nombre: validos.nombre.trim(),
      apellido: validos.apellido.trim(),
      numeroDocumento: Number(validos.numeroDocumento),
      fechaNacimiento: validos.fechaNacimiento || null,
      sexo: validos.sexo as Sexo,
      telefono: validos.telefono.trim() || null,
      email: validos.email.trim() || null,
      domicilio: validos.domicilio.trim() || null,
      obraSocial: validos.obraSocial.trim() || null,
    };
    onSubmit(payload);
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Nuevo paciente"
      description="Ficha global: sin ámbito por hospital."
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel="Dar de alta"
    >
      {/* `noValidate`: sin esto la validacion nativa bloquea el submit antes
          de que corra `handleSubmit`. */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {errorMessage ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            name="nombre"
            label="Nombre"
            isRequired
            errorMessage={errores.nombre}
          >
            <Input
              value={values.nombre}
              onChange={(evento) => set('nombre', evento.target.value)}
            />
          </FormField>

          <FormField
            name="apellido"
            label="Apellido"
            isRequired
            errorMessage={errores.apellido}
          >
            <Input
              value={values.apellido}
              onChange={(evento) => set('apellido', evento.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            name="numeroDocumento"
            label="Documento"
            isRequired
            errorMessage={errores.numeroDocumento}
          >
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={values.numeroDocumento}
              onChange={(evento) => set('numeroDocumento', evento.target.value)}
            />
          </FormField>

          <FormField
            name="fechaNacimiento"
            label="Fecha de nacimiento"
            description="Opcional."
            errorMessage={errores.fechaNacimiento}
          >
            <Input
              type="date"
              value={values.fechaNacimiento}
              onChange={(evento) => set('fechaNacimiento', evento.target.value)}
            />
          </FormField>
        </div>

        <Select
          name="sexo"
          label="Sexo"
          value={values.sexo}
          onChange={(valor) => set('sexo', valor)}
          errorMessage={errores.sexo}
          options={OPCIONES_SEXO}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            name="telefono"
            label="Teléfono"
            errorMessage={errores.telefono}
          >
            <Input
              value={values.telefono}
              onChange={(evento) => set('telefono', evento.target.value)}
            />
          </FormField>

          <FormField name="email" label="Email" errorMessage={errores.email}>
            <Input
              type="email"
              value={values.email}
              onChange={(evento) => set('email', evento.target.value)}
            />
          </FormField>
        </div>

        <FormField
          name="obraSocial"
          label="Obra social"
          errorMessage={errores.obraSocial}
        >
          <Input
            value={values.obraSocial}
            onChange={(evento) => set('obraSocial', evento.target.value)}
          />
        </FormField>

        <FormField
          name="domicilio"
          label="Domicilio"
          errorMessage={errores.domicilio}
        >
          <Input
            value={values.domicilio}
            onChange={(evento) => set('domicilio', evento.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}
