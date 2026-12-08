import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { useRegistrarFormularioIA } from '@/context/ia-formularios';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useDisponibilidadProfesional } from '@/hooks/useProfesionales';
import { ApiError } from '@/lib/http';
import {
  ETIQUETAS_SUBTIPO,
  type CrearProfesionalRequest,
  type DisponibilidadProfesional,
  type Especialidad,
  type SubtipoProfesional,
} from '@/types/profesional';
import type { Sexo } from '@/types/auth';

type Values = {
  nombre: string;
  apellido: string;
  fechaNacimiento: string;
  sexo: Sexo | '';
  telefono: string;
  email: string;
  domicilio: string;
  password: string;
  passwordConfirmacion: string;
  subtipo: SubtipoProfesional | '';
  numeroMatricula: string;
  especialidades: string[];
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  hospitalId: string;
  hospitalNombre: string;
  especialidades: Especialidad[];
  /** DNI precargado cuando se agrega una profesión a un profesional existente. */
  documentoInicial?: string;
  /** Subtipos que ya tiene y no deben poder elegirse de nuevo. */
  subtiposExcluidos?: SubtipoProfesional[];
  isSubmitting?: boolean;
  errorMessage?: string;
  onSubmit: (payload: CrearProfesionalRequest) => void;
};

const OPCIONES_SEXO: { value: Sexo; label: string }[] = [
  { value: 'Masculino', label: 'Masculino' },
  { value: 'Femenino', label: 'Femenino' },
  { value: 'Otro', label: 'Otro' },
];

const OPCIONES_SUBTIPO = (
  Object.entries(ETIQUETAS_SUBTIPO) as [SubtipoProfesional, string][]
).map(([value, label]) => ({ value, label }));

const VALORES_INICIALES: Values = {
  nombre: '',
  apellido: '',
  fechaNacimiento: '',
  sexo: '',
  telefono: '',
  email: '',
  domicilio: '',
  password: '',
  passwordConfirmacion: '',
  subtipo: '',
  numeroMatricula: '',
  especialidades: [],
};

const FECHA_NACIMIENTO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Alta DNI-primero: el documento decide si creamos persona+cuenta, sólo cuenta
 * o sólo el subtipo/rol sobre una cuenta existente. El hospital siempre es el
 * que está en alcance (el backend lo revalida).
 */
export function ProfesionalFormModal({
  isOpen,
  onOpenChange,
  hospitalId,
  hospitalNombre,
  especialidades,
  documentoInicial = '',
  subtiposExcluidos = [],
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [documento, setDocumento] = useState(documentoInicial);
  const [disponibilidad, setDisponibilidad] =
    useState<DisponibilidadProfesional | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [errorDocumento, setErrorDocumento] = useState<string | null>(null);
  const [values, setValues] = useState<Values>(VALORES_INICIALES);
  const [errores, setErrores] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );
  const consultar = useDisponibilidadProfesional();

  const set = <K extends keyof Values>(campo: K, valor: Values[K]) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  const fase = disponibilidad ? 'datos' : 'documento';
  const personaNueva = disponibilidad?.estado === 'disponible';
  const necesitaPassword =
    personaNueva || disponibilidad?.estado === 'persona_sin_cuenta';
  const opcionesSubtipo = OPCIONES_SUBTIPO.filter(
    (opcion) => !subtiposExcluidos.includes(opcion.value),
  );
  const subtipoYaRegistrado =
    disponibilidad?.estado === 'ya_profesional' &&
    Boolean(
      values.subtipo && disponibilidad.subtipos?.includes(values.subtipo),
    );

  function validarDocumento(): boolean {
    const numero = Number(documento);
    if (!documento.trim() || !Number.isInteger(numero) || numero <= 0) {
      setErrorDocumento('Ingresá un documento válido.');
      return false;
    }
    setErrorDocumento(null);
    return true;
  }

  function validarDatos(): boolean {
    const errores_: Partial<Record<keyof Values, string>> = {};

    if (!values.subtipo) {
      errores_.subtipo = 'Seleccioná el tipo de profesional.';
    }
    if (!values.numeroMatricula.trim()) {
      errores_.numeroMatricula = 'Ingresá el número de matrícula.';
    }

    if (personaNueva) {
      if (!values.nombre.trim()) errores_.nombre = 'Ingresá el nombre.';
      if (!values.apellido.trim()) errores_.apellido = 'Ingresá el apellido.';
      if (!values.sexo) errores_.sexo = 'Seleccioná el sexo.';
      if (!values.email.trim())
        errores_.email = 'Ingresá el correo electrónico.';
    }

    if (necesitaPassword) {
      if (values.password.length < 6) {
        errores_.password = 'La contraseña debe tener al menos 6 caracteres.';
      }
      if (values.password !== values.passwordConfirmacion) {
        errores_.passwordConfirmacion = 'Las contraseñas no coinciden.';
      }
    }

    if (
      values.fechaNacimiento &&
      !FECHA_NACIMIENTO.test(values.fechaNacimiento)
    ) {
      errores_.fechaNacimiento = 'La fecha debe tener formato AAAA-MM-DD.';
    }

    setErrores(errores_);
    return Object.keys(errores_).length === 0;
  }

  async function verificarDocumento() {
    setCheckError(null);
    if (!validarDocumento()) return;

    try {
      const resultado = await consultar.mutateAsync({
        numeroDocumento: documento.trim(),
        idHospital: hospitalId || undefined,
      });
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
    if (!disponibilidad || subtipoYaRegistrado || !validarDatos()) return;

    const comun = {
      subtipo: values.subtipo as SubtipoProfesional,
      numeroMatricula: values.numeroMatricula.trim(),
      idEspecialidades:
        values.subtipo === 'medico' ? values.especialidades : [],
      idHospital: hospitalId || undefined,
    };

    if (personaNueva) {
      onSubmit({
        ...comun,
        nombre: values.nombre.trim(),
        apellido: values.apellido.trim(),
        numeroDocumento: Number(documento.trim()),
        fechaNacimiento: values.fechaNacimiento || null,
        sexo: values.sexo as Sexo,
        telefono: values.telefono.trim() || null,
        email: values.email.trim(),
        domicilio: values.domicilio.trim() || null,
        password: values.password,
        passwordConfirmacion: values.passwordConfirmacion,
      });
      return;
    }

    onSubmit({
      ...comun,
      idPersona: disponibilidad.persona?.id,
      ...(necesitaPassword
        ? {
            password: values.password,
            passwordConfirmacion: values.passwordConfirmacion,
          }
        : {}),
    });
  }

  function cambiarDocumento() {
    setDisponibilidad(null);
    setCheckError(null);
    setErrorDocumento(null);
    setValues(VALORES_INICIALES);
    setErrores({});
  }

  function alternarEspecialidad(id: string) {
    set(
      'especialidades',
      values.especialidades.includes(id)
        ? values.especialidades.filter((item) => item !== id)
        : [...values.especialidades, id],
    );
  }

  /** Campos obligatorios según la fase y el estado de la persona. */
  function faltantes(): string[] {
    if (fase === 'documento') {
      return documento.trim() ? [] : ['numeroDocumento'];
    }
    if (subtipoYaRegistrado) return [];
    const faltan: string[] = [];
    if (!values.subtipo) faltan.push('subtipo');
    if (!values.numeroMatricula.trim()) faltan.push('numeroMatricula');
    if (personaNueva) {
      if (!values.nombre.trim()) faltan.push('nombre');
      if (!values.apellido.trim()) faltan.push('apellido');
      if (!values.sexo) faltan.push('sexo');
      if (!values.email.trim()) faltan.push('email');
    }
    if (necesitaPassword) {
      if (values.password.length < 6) faltan.push('password');
      if (values.password !== values.passwordConfirmacion) {
        faltan.push('passwordConfirmacion');
      }
    }
    return faltan;
  }

  useRegistrarFormularioIA(
    'profesional',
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
        'subtipo',
        'numeroMatricula',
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
        // La contraseña nunca sale del formulario, ni siquiera al asistente.
        valores: {
          numeroDocumento: documento,
          nombre: values.nombre,
          apellido: values.apellido,
          fechaNacimiento: values.fechaNacimiento,
          sexo: values.sexo,
          telefono: values.telefono,
          email: values.email,
          domicilio: values.domicilio,
          subtipo: values.subtipo,
          numeroMatricula: values.numeroMatricula,
        },
        faltan: faltantes(),
        accionesDisponibles:
          fase === 'documento'
            ? ['verificar']
            : subtipoYaRegistrado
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
          if (fase !== 'datos' || subtipoYaRegistrado) return false;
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
      title={documentoInicial ? 'Profesión adicional' : 'Nuevo profesional'}
      description={`Alta en ${hospitalNombre || 'el hospital en alcance'}.`}
      isLoading={isSubmitting || consultar.isPending}
      onConfirm={() => void confirmar()}
      confirmLabel={
        fase === 'documento' ? 'Verificar documento' : 'Dar de alta'
      }
      confirmDisabled={subtipoYaRegistrado}
    >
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
            errorMessage={errorDocumento ?? undefined}
            description="Lo buscamos antes de pedirte los datos."
          >
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={documento}
              onChange={(evento) => {
                setDocumento(evento.target.value);
                setErrorDocumento(null);
                setCheckError(null);
              }}
            />
          </FormField>
        ) : null}

        {disponibilidad ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 rounded-md bg-sky-50 p-3 text-sm text-sky-800">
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
                  {disponibilidad.estado === 'ya_profesional'
                    ? 'Esta persona ya es profesional.'
                    : disponibilidad.estado === 'persona_sin_cuenta'
                      ? 'La persona existe sin cuenta: necesitamos una contraseña.'
                      : disponibilidad.estado === 'con_cuenta_sin_subtipo'
                        ? 'La persona tiene cuenta: cargamos el subtipo y el rol.'
                        : 'Completá los datos para crear la cuenta.'}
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

            {personaNueva ? (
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
                    onChange={(valor) => set('sexo', valor as Sexo | '')}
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
                    label="Correo electrónico"
                    isRequired
                    errorMessage={errores.email}
                  >
                    <Input
                      type="email"
                      value={values.email}
                      onChange={(evento) => set('email', evento.target.value)}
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
                    onChange={(evento) => set('domicilio', evento.target.value)}
                  />
                </FormField>
              </>
            ) : null}

            {necesitaPassword ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  name="password"
                  label="Contraseña"
                  isRequired
                  errorMessage={errores.password}
                >
                  <Input
                    type="password"
                    value={values.password}
                    onChange={(evento) => set('password', evento.target.value)}
                  />
                </FormField>
                <FormField
                  name="passwordConfirmacion"
                  label="Confirmar contraseña"
                  isRequired
                  errorMessage={errores.passwordConfirmacion}
                >
                  <Input
                    type="password"
                    value={values.passwordConfirmacion}
                    onChange={(evento) =>
                      set('passwordConfirmacion', evento.target.value)
                    }
                  />
                </FormField>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                name="subtipo"
                label="Tipo de profesional"
                value={values.subtipo}
                onChange={(valor) =>
                  set('subtipo', valor as SubtipoProfesional | '')
                }
                errorMessage={errores.subtipo}
                options={opcionesSubtipo}
                placeholder="Elegí un tipo"
              />
              <FormField
                name="numeroMatricula"
                label="Número de matrícula"
                isRequired
                errorMessage={errores.numeroMatricula}
              >
                <Input
                  value={values.numeroMatricula}
                  onChange={(evento) =>
                    set('numeroMatricula', evento.target.value)
                  }
                />
              </FormField>
            </div>

            {disponibilidad.subtipos && disponibilidad.subtipos.length > 0 ? (
              <p className="text-sm text-primary-dark/70">
                Subtipos ya registrados:{' '}
                {disponibilidad.subtipos
                  .map((subtipo) => ETIQUETAS_SUBTIPO[subtipo])
                  .join(', ')}
                .
              </p>
            ) : null}

            {subtipoYaRegistrado ? (
              <p role="alert" className="text-sm text-red-600">
                Ya tiene registrado ese tipo de profesional. Elegí otro o
                cancelá.
              </p>
            ) : null}

            {values.subtipo === 'medico' ? (
              <fieldset className="space-y-2 rounded-md border border-border p-3">
                <legend className="text-sm font-medium">Especialidades</legend>
                {especialidades.length === 0 ? (
                  <p className="text-sm text-primary-dark/60">
                    No hay especialidades en el catálogo.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {especialidades.map((especialidad) => (
                      <label
                        key={especialidad.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={values.especialidades.includes(
                            especialidad.id,
                          )}
                          onChange={() => alternarEspecialidad(especialidad.id)}
                        />
                        {especialidad.nombre}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            ) : null}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
