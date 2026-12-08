import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type {
  ActualizarPacienteRequest,
  Paciente,
  Sexo,
} from '@/types/paciente';

type Values = {
  nombre: string;
  apellido: string;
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
  paciente: Paciente | null;
  isSubmitting?: boolean;
  /** Error del server (p. ej. 409 email repetido). */
  errorMessage?: string;
  onSubmit: (payload: ActualizarPacienteRequest) => void;
};

const FECHA_NACIMIENTO = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function valoresIniciales(paciente: Paciente | null): Values {
  return {
    nombre: paciente?.nombre ?? '',
    apellido: paciente?.apellido ?? '',
    fechaNacimiento: paciente?.fechaNacimiento ?? '',
    sexo: paciente?.sexo ?? '',
    telefono: paciente?.telefono ?? '',
    email: paciente?.email ?? '',
    domicilio: paciente?.domicilio ?? '',
    obraSocial: paciente?.obraSocial ?? '',
  };
}

/**
 * Edicion de la ficha del paciente. El documento es inmutable: se muestra
 * deshabilitado y no viaja en el `PATCH`.
 */
export function PacienteEditarModal({
  isOpen,
  onOpenChange,
  paciente,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() =>
    valoresIniciales(paciente),
  );
  const [errores, setErrores] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );

  if (!paciente) {
    return null;
  }

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  function validar(): Values | null {
    const encontrados: Partial<Record<keyof Values, string>> = {};

    if (!values.nombre.trim()) {
      encontrados.nombre = 'Ingresá el nombre.';
    } else if (values.nombre.trim().length > LIMITES.nombre) {
      encontrados.nombre = `Máximo ${LIMITES.nombre} caracteres.`;
    }

    if (!values.apellido.trim()) {
      encontrados.apellido = 'Ingresá el apellido.';
    } else if (values.apellido.trim().length > LIMITES.apellido) {
      encontrados.apellido = `Máximo ${LIMITES.apellido} caracteres.`;
    }

    if (
      values.fechaNacimiento &&
      !FECHA_NACIMIENTO.test(values.fechaNacimiento)
    ) {
      encontrados.fechaNacimiento = 'La fecha debe tener formato AAAA-MM-DD.';
    }

    if (!values.sexo) {
      encontrados.sexo = 'Seleccioná el sexo.';
    }

    const email = values.email.trim();
    if (email && !EMAIL_RE.test(email)) {
      encontrados.email = 'Email inválido.';
    }

    for (const campo of [
      'telefono',
      'email',
      'domicilio',
      'obraSocial',
    ] as const) {
      if (values[campo].length > LIMITES[campo]) {
        encontrados[campo] = `Máximo ${LIMITES[campo]} caracteres.`;
      }
    }

    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return null;
    return values;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const validos = validar();
    if (!validos) return;

    // `null` limpia el dato en el server; `''` chocaría con el índice único
    // del email entre pacientes sin email.
    const payload: ActualizarPacienteRequest = {
      nombre: validos.nombre.trim(),
      apellido: validos.apellido.trim(),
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
      title={`Editar ${paciente.apellido}, ${paciente.nombre}`}
      description="El documento no se modifica."
      isLoading={isSubmitting}
      isError={Boolean(errorMessage)}
      errorMessage={errorMessage}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel="Guardar cambios"
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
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
          <FormField name="numeroDocumento" label="Documento">
            <Input
              value={paciente.numeroDocumento.toLocaleString('es-AR')}
              disabled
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
