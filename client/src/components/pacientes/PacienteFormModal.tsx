import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { useRegistrarFormularioIA } from '@/context/ia-formularios';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useDisponibilidadPaciente } from '@/hooks/usePacientes';
import { ApiError } from '@/lib/http';
import type {
  CrearPacienteRequest,
  DisponibilidadPaciente,
  Sexo,
} from '@/types/paciente';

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

/**
 * Alta DNI-primero: primero se verifica el documento y, según el estado, se
 * piden los datos de la ficha (persona nueva) o sólo los del rol (persona ya
 * existente, con o sin cuenta). El backend decide la operación exacta.
 */
export function PacienteFormModal({
  isOpen,
  onOpenChange,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [documento, setDocumento] = useState('');
  const [disponibilidad, setDisponibilidad] =
    useState<DisponibilidadPaciente | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [values, setValues] = useState<Values>(VALORES_INICIALES);
  const [errores, setErrores] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );
  const consultar = useDisponibilidadPaciente();

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  const fase = disponibilidad ? 'datos' : 'documento';
  const personaVinculada =
    disponibilidad?.estado === 'persona_sin_cuenta' ||
    disponibilidad?.estado === 'con_cuenta_sin_rol';
  const yaEsPaciente = disponibilidad?.estado === 'ya_paciente';

  function validarDocumento(): boolean {
    const numero = Number(documento);
    if (!documento.trim() || !Number.isInteger(numero) || numero <= 0) {
      setErrores({ numeroDocumento: 'Ingresá un documento válido.' });
      return false;
    }
    setErrores({});
    return true;
  }

  function validarDatos(): Values | null {
    const errores_: Partial<Record<keyof Values, string>> = {};

    if (personaVinculada) {
      if (values.obraSocial.length > LIMITES.obraSocial) {
        errores_.obraSocial = `Máximo ${LIMITES.obraSocial} caracteres.`;
      }
    } else {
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
    }

    setErrores(errores_);
    if (Object.keys(errores_).length > 0) return null;
    return values;
  }

  async function verificarDocumento() {
    setCheckError(null);
    if (!validarDocumento()) return;

    try {
      const resultado = await consultar.mutateAsync(documento.trim());
      setDisponibilidad(resultado);
    } catch (error) {
      setCheckError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo verificar el documento. Intentá de nuevo.',
      );
    }
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void confirmar();
  }

  async function confirmar() {
    if (fase === 'documento') {
      await verificarDocumento();
      return;
    }
    if (yaEsPaciente || !disponibilidad) return;

    const validos = validarDatos();
    if (!validos) return;

    if (personaVinculada) {
      onSubmit({
        idPersona: disponibilidad.persona?.id,
        obraSocial: validos.obraSocial.trim() || null,
      });
      return;
    }

    // `null` deja el campo vacío en el server; un `''` chocaría con el índice
    // único `persona_email_lower_idx` entre pacientes sin email.
    onSubmit({
      nombre: validos.nombre.trim(),
      apellido: validos.apellido.trim(),
      numeroDocumento: Number(documento.trim()),
      fechaNacimiento: validos.fechaNacimiento || null,
      sexo: validos.sexo as Sexo,
      telefono: validos.telefono.trim() || null,
      email: validos.email.trim() || null,
      domicilio: validos.domicilio.trim() || null,
      obraSocial: validos.obraSocial.trim() || null,
    });
  }

  function cambiarDocumento() {
    setDisponibilidad(null);
    setCheckError(null);
    setValues(VALORES_INICIALES);
    setErrores({});
  }

  /** Campos obligatorios que todavía faltan según la fase actual. */
  function faltantes(): string[] {
    if (fase === 'documento') {
      return documento.trim() ? [] : ['numeroDocumento'];
    }
    if (yaEsPaciente || personaVinculada) return [];
    const faltan: string[] = [];
    if (!values.nombre.trim()) faltan.push('nombre');
    if (!values.apellido.trim()) faltan.push('apellido');
    if (!values.sexo) faltan.push('sexo');
    return faltan;
  }

  useRegistrarFormularioIA(
    'paciente',
    isOpen,
    (valores) => {
      if (valores.numeroDocumento !== undefined) {
        setDocumento(valores.numeroDocumento);
        setDisponibilidad(null);
      }
      const campos: (keyof Values)[] = [
        'nombre',
        'apellido',
        'fechaNacimiento',
        'sexo',
        'telefono',
        'email',
        'domicilio',
        'obraSocial',
      ];
      const cambios: Record<string, string> = {};
      for (const campo of campos) {
        if (valores[campo] !== undefined) cambios[campo] = valores[campo];
      }
      if (Object.keys(cambios).length === 0) return;
      setValues((prev) => ({ ...prev, ...cambios }) as Values);
      setErrores((prev) => {
        const copia = { ...prev };
        for (const campo of Object.keys(cambios) as (keyof Values)[]) {
          delete copia[campo];
        }
        return copia;
      });
    },
    {
      clave: JSON.stringify({
        fase,
        documento,
        values,
        estado: disponibilidad?.estado,
      }),
      estado: () => ({
        paso: fase,
        valores: {
          numeroDocumento: documento,
          nombre: values.nombre,
          apellido: values.apellido,
          fechaNacimiento: values.fechaNacimiento,
          sexo: values.sexo,
          telefono: values.telefono,
          email: values.email,
          domicilio: values.domicilio,
          obraSocial: values.obraSocial,
        },
        faltan: faltantes(),
        accionesDisponibles:
          fase === 'documento'
            ? ['verificar']
            : yaEsPaciente
              ? []
              : ['confirmar'],
      }),
      ejecutar: (accion) => {
        if (accion === 'verificar') {
          if (fase !== 'documento' || !validarDocumento()) return false;
          void verificarDocumento();
          return true;
        }
        if (accion === 'confirmar') {
          if (fase !== 'datos' || yaEsPaciente) return false;
          void confirmar();
          return true;
        }
        return false;
      },
    },
  );

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Nuevo paciente"
      description="Ficha global: sin ámbito por hospital."
      isLoading={isSubmitting || consultar.isPending}
      onConfirm={() => void confirmar()}
      confirmLabel={
        fase === 'documento' ? 'Verificar documento' : 'Dar de alta'
      }
      confirmDisabled={yaEsPaciente}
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

        {checkError ? (
          <p role="alert" className="text-sm text-red-600">
            {checkError}
          </p>
        ) : null}

        {fase === 'documento' ? (
          <FormField
            name="numeroDocumento"
            label="Documento"
            isRequired
            errorMessage={errores.numeroDocumento}
            description="Lo buscamos antes de pedirte los datos."
          >
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={documento}
              onChange={(evento) => {
                setDocumento(evento.target.value);
                setErrores({});
                setCheckError(null);
              }}
            />
          </FormField>
        ) : null}

        {disponibilidad ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-md bg-sky-50 p-3 text-sm text-sky-800">
              <div>
                {disponibilidad.persona ? (
                  <>
                    <p className="font-medium">
                      {disponibilidad.persona.nombre}{' '}
                      {disponibilidad.persona.apellido}
                    </p>
                    <p>Documento {disponibilidad.persona.numeroDocumento}</p>
                  </>
                ) : (
                  <p>No encontramos una ficha con ese documento.</p>
                )}
                <p className="mt-1">
                  {disponibilidad.estado === 'ya_paciente'
                    ? 'Esta persona ya esta en el sistema.'
                    : disponibilidad.estado === 'persona_sin_cuenta'
                      ? 'La persona existe sin cuenta: sólo cargamos los datos del rol.'
                      : disponibilidad.estado === 'con_cuenta_sin_rol'
                        ? 'La persona tiene cuenta: le agregamos el rol de paciente.'
                        : 'Completá los datos para crear la ficha.'}
                </p>
              </div>
              <button
                type="button"
                className="shrink-0 text-sm underline"
                onClick={cambiarDocumento}
              >
                Cambiar documento
              </button>
            </div>

            {yaEsPaciente ? null : (
              <>
                {!personaVinculada ? (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        name="nombre"
                        label="Nombre"
                        isRequired
                        errorMessage={errores.nombre}
                      >
                        <Input
                          value={values.nombre}
                          onChange={(evento) =>
                            set('nombre', evento.target.value)
                          }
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
                          onChange={(evento) =>
                            set('apellido', evento.target.value)
                          }
                        />
                      </FormField>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        name="fechaNacimiento"
                        label="Fecha de nacimiento"
                        description="Opcional."
                        errorMessage={errores.fechaNacimiento}
                      >
                        <Input
                          type="date"
                          value={values.fechaNacimiento}
                          onChange={(evento) =>
                            set('fechaNacimiento', evento.target.value)
                          }
                        />
                      </FormField>

                      <Select
                        name="sexo"
                        label="Sexo"
                        value={values.sexo}
                        onChange={(valor) => set('sexo', valor)}
                        errorMessage={errores.sexo}
                        options={OPCIONES_SEXO}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        name="telefono"
                        label="Teléfono"
                        errorMessage={errores.telefono}
                      >
                        <Input
                          value={values.telefono}
                          onChange={(evento) =>
                            set('telefono', evento.target.value)
                          }
                        />
                      </FormField>

                      <FormField
                        name="email"
                        label="Email"
                        errorMessage={errores.email}
                      >
                        <Input
                          type="email"
                          value={values.email}
                          onChange={(evento) =>
                            set('email', evento.target.value)
                          }
                        />
                      </FormField>
                    </div>

                    <FormField
                      name="domicilio"
                      label="Domicilio"
                      errorMessage={errores.domicilio}
                    >
                      <Input
                        value={values.domicilio}
                        onChange={(evento) =>
                          set('domicilio', evento.target.value)
                        }
                      />
                    </FormField>
                  </>
                ) : null}

                <FormField
                  name="obraSocial"
                  label="Obra social"
                  description="Opcional. Dato propio del rol de paciente."
                  errorMessage={errores.obraSocial}
                >
                  <Input
                    value={values.obraSocial}
                    onChange={(evento) =>
                      set('obraSocial', evento.target.value)
                    }
                  />
                </FormField>
              </>
            )}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
