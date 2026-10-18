import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type {
  Condicion,
  CrearCondicionRequest,
  EditarCondicionRequest,
} from '@/types/condicion';

type Values = {
  nombre: string;
  tipo: string;
  descripcion: string;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  modo: 'alta' | 'edicion';
  /** Ficha a editar. Solo se usa en modo `edicion`. */
  condicion?: Condicion | null;
  isSubmitting?: boolean;
  /** Error del server (p. ej. 409 nombre repetido), visible sin perder el form. */
  errorMessage?: string;
  onSubmit: (payload: CrearCondicionRequest | EditarCondicionRequest) => void;
};

function valoresIniciales(condicion?: Condicion | null): Values {
  return {
    nombre: condicion?.nombre ?? '',
    tipo: condicion?.tipo ?? '',
    descripcion: condicion?.descripcion ?? '',
  };
}

export function CondicionFormModal({
  isOpen,
  onOpenChange,
  modo,
  condicion,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() =>
    valoresIniciales(condicion),
  );
  const [nombreError, setNombreError] = useState<string | undefined>();

  const esAlta = modo === 'alta';

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    if (campo === 'nombre') setNombreError(undefined);
  };

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    if (!values.nombre.trim()) {
      setNombreError('Ingresá el nombre de la condición.');
      return;
    }
    if (values.nombre.trim().length > 100) {
      setNombreError('Máximo 100 caracteres.');
      return;
    }

    // `null` limpia el campo en el server; vacío y ausente no son lo mismo.
    const payload: CrearCondicionRequest | EditarCondicionRequest = {
      nombre: values.nombre.trim(),
      tipo: values.tipo.trim() || null,
      descripcion: values.descripcion.trim() || null,
    };
    onSubmit(payload);
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={esAlta ? 'Nueva condición' : 'Editar condición'}
      description={
        esAlta
          ? 'Catálogo global: aparece en todos los hospitales.'
          : `Actualizá ${condicion?.nombre ?? ''}.`
      }
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel={esAlta ? 'Crear condición' : 'Guardar cambios'}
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

        <FormField
          name="nombre"
          label="Nombre"
          isRequired
          errorMessage={nombreError}
        >
          <Input
            value={values.nombre}
            onChange={(evento) => set('nombre', evento.target.value)}
          />
        </FormField>

        <FormField
          name="tipo"
          label="Tipo"
          description="Categoría libre: Alergia, Respiratoria, Crónica…"
        >
          <Input
            value={values.tipo}
            onChange={(evento) => set('tipo', evento.target.value)}
          />
        </FormField>

        <FormField
          name="descripcion"
          label="Descripción"
          description="Qué es la condición, en una línea."
        >
          <Input
            value={values.descripcion}
            onChange={(evento) => set('descripcion', evento.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}
