import { Button, Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { cuitValido, formatearCuit, normalizarCuit } from '@/lib/cuit';
import type {
  CrearHospitalRequest,
  EditarHospitalRequest,
  Hospital,
} from '@/types/hospital';

type Values = {
  nombre: string;
  cuit: string;
  telefono: string;
  email: string;
  direccion: string;
  ciudad: string;
  provincia: string;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  modo: 'alta' | 'edicion';
  /** Ficha a editar. Solo se usa en modo `edicion`. */
  hospital?: Hospital | null;
  isSubmitting?: boolean;
  /** Error del server (p. ej. 409 nombre o CUIT repetidos), visible sin perder el form. */
  errorMessage?: string;
  onSubmit: (payload: CrearHospitalRequest | EditarHospitalRequest) => void;
  /**
   * Con `hospitales.configurar` el modal de edición muestra la sección "Logo
   * institucional" (preview, subir/reemplazar, quitar). El upload es una
   * mutación aparte: cada click sube/borra y el modal queda abierto.
   */
  puedeEditarLogo?: boolean;
  onSubirLogo?: (archivo: File) => void;
  onQuitarLogo?: () => void;
  isSubiendoLogo?: boolean;
  logoError?: string | null;
};

function valoresIniciales(hospital?: Hospital | null): Values {
  return {
    nombre: hospital?.nombre ?? '',
    cuit: formatearCuit(hospital?.cuit ?? ''),
    telefono: hospital?.telefono ?? '',
    email: hospital?.email ?? '',
    direccion: hospital?.direccion ?? '',
    ciudad: hospital?.ciudad ?? '',
    provincia: hospital?.provincia ?? '',
  };
}

const LIMITES = {
  nombre: 100,
  cuit: 13,
  telefono: 20,
  email: 255,
  direccion: 255,
  ciudad: 100,
  provincia: 100,
};

export function HospitalFormModal({
  isOpen,
  onOpenChange,
  modo,
  hospital,
  isSubmitting = false,
  errorMessage,
  onSubmit,
  puedeEditarLogo = false,
  onSubirLogo,
  onQuitarLogo,
  isSubiendoLogo = false,
  logoError,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<Values>(() =>
    valoresIniciales(hospital),
  );
  const [errores, setErrores] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );

  const esAlta = modo === 'alta';

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  function validar(): Values | null {
    const errores_: Partial<Record<keyof Values, string>> = {};

    if (!values.nombre.trim()) {
      errores_.nombre = 'Ingresá el nombre del hospital.';
    } else if (values.nombre.trim().length > LIMITES.nombre) {
      errores_.nombre = `Máximo ${LIMITES.nombre} caracteres.`;
    }

    if (!values.cuit.trim()) {
      errores_.cuit = 'Ingresá el CUIT del hospital.';
    } else if (!cuitValido(values.cuit)) {
      errores_.cuit = 'El CUIT no es válido (dígito verificador incorrecto).';
    }

    for (const campo of [
      'telefono',
      'email',
      'direccion',
      'ciudad',
      'provincia',
    ] as const) {
      if (values[campo].length > LIMITES[campo]) {
        errores_[campo] = `Máximo ${LIMITES[campo]} caracteres.`;
      }
    }

    setErrores(errores_);
    return Object.keys(errores_).length > 0 ? null : values;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const validos = validar();
    if (!validos) return;

    // `null` limpia el campo en el server; vacío y ausente no son lo mismo.
    // El CUIT se envía normalizado (11 dígitos): la validación de arriba ya
    // garantiza que el dígito verificador es correcto.
    const payload: CrearHospitalRequest | EditarHospitalRequest = {
      nombre: validos.nombre.trim(),
      cuit: normalizarCuit(validos.cuit) ?? validos.cuit.trim(),
      telefono: validos.telefono.trim() || null,
      email: validos.email.trim() || null,
      direccion: validos.direccion.trim() || null,
      ciudad: validos.ciudad.trim() || null,
      provincia: validos.provincia.trim() || null,
    };
    onSubmit(payload);
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={esAlta ? 'Nuevo hospital' : 'Editar hospital'}
      description={
        esAlta
          ? 'La tolerancia nace en 0 min y después se ajusta por configuración.'
          : `Actualizá ${hospital?.nombre ?? ''}.`
      }
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel={esAlta ? 'Crear hospital' : 'Guardar cambios'}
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
            name="cuit"
            label="CUIT"
            isRequired
            errorMessage={errores.cuit}
          >
            <Input
              inputMode="numeric"
              value={values.cuit}
              onChange={(evento) =>
                set('cuit', formatearCuit(evento.target.value))
              }
            />
          </FormField>
        </div>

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
          name="direccion"
          label="Dirección"
          errorMessage={errores.direccion}
        >
          <Input
            value={values.direccion}
            onChange={(evento) => set('direccion', evento.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField name="ciudad" label="Ciudad" errorMessage={errores.ciudad}>
            <Input
              value={values.ciudad}
              onChange={(evento) => set('ciudad', evento.target.value)}
            />
          </FormField>

          <FormField
            name="provincia"
            label="Provincia"
            errorMessage={errores.provincia}
          >
            <Input
              value={values.provincia}
              onChange={(evento) => set('provincia', evento.target.value)}
            />
          </FormField>
        </div>

        {modo === 'edicion' && hospital && puedeEditarLogo ? (
          <section
            aria-label="Logo institucional"
            className="border-primary/15 bg-primary/[0.03] rounded-xl border p-4"
          >
            <h3 className="mb-3 text-sm font-semibold">Logo institucional</h3>
            <div className="flex flex-wrap items-center gap-3">
              <HospitalLogo
                logoUrl={hospital.logoUrl}
                nombre={hospital.nombre}
                size="md"
                fallback="iniciales"
              />
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  isDisabled={isSubiendoLogo}
                  onPress={() => logoInputRef.current?.click()}
                >
                  {isSubiendoLogo ? 'Subiendo…' : 'Subir / reemplazar'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={isSubiendoLogo}
                  onPress={() => onQuitarLogo?.()}
                >
                  Quitar
                </Button>
              </div>
              <p className="w-full text-xs text-primary-dark/60">
                PNG de hasta 2 MB.
              </p>
            </div>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png"
              tabIndex={-1}
              className="sr-only"
              onChange={(evento) => {
                const archivo = evento.target.files?.[0];
                if (archivo && onSubirLogo) {
                  onSubirLogo(archivo);
                }
                // Permitir volver a elegir el mismo archivo en el próximo click.
                evento.target.value = '';
              }}
            />
            {logoError ? (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {logoError}
              </p>
            ) : null}
          </section>
        ) : null}
      </form>
    </Modal>
  );
}
