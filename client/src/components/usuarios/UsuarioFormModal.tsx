import { Button, Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { Sexo } from '@/types/auth';
import {
  ETIQUETAS_ROL,
  ROLES_ASIGNABLES,
  esRolProfesional,
  type ActualizarUsuarioRequest,
  type CrearUsuarioRequest,
  type RolAsignable,
  type RolProfesional,
  type Usuario,
  type UsuarioDetalle,
} from '@/types/usuario';

export type ModoUsuario = 'alta' | 'edicion';

export type PayloadUsuarioForm =
  | { modo: 'alta'; data: CrearUsuarioRequest }
  | { modo: 'edicion'; data: ActualizarUsuarioRequest };

type Values = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  sexo: Sexo | '';
  telefono: string;
  email: string;
  domicilio: string;
  password: string;
  passwordConfirmacion: string;
  roles: RolAsignable[];
  /** Matrícula propia de cada rol profesional seleccionado. */
  matriculas: Partial<Record<RolProfesional, string>>;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  modo: ModoUsuario;
  /** Ficha a editar. Solo se usa en modo `edicion`. */
  usuario?: UsuarioDetalle | Usuario | null;
  isSubmitting?: boolean;
  /** Errores del server mapeados por campo. */
  errores?: Record<string, string>;
  onSubmit: (payload: PayloadUsuarioForm) => void;
};

const SEXOS: Sexo[] = ['Masculino', 'Femenino', 'Otro'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function valoresIniciales(usuario?: UsuarioDetalle | Usuario | null): Values {
  return {
    nombre: usuario?.nombre ?? '',
    apellido: usuario?.apellido ?? '',
    numeroDocumento: '',
    fechaNacimiento: '',
    sexo: '',
    telefono: '',
    email: usuario?.email ?? '',
    domicilio: '',
    password: '',
    passwordConfirmacion: '',
    roles: [],
    matriculas: {},
  };
}

function sinEspacios(valor: string): string | undefined {
  const limpio = valor.trim();
  return limpio.length > 0 ? limpio : undefined;
}

type TextCampoProps = {
  name: string;
  label: string;
  value: string;
  onChange: (valor: string) => void;
  type?: 'text' | 'email' | 'password' | 'date';
  description?: string;
  isRequired?: boolean;
  errorMessage?: string;
};

function TextCampo({
  name,
  label,
  value,
  onChange,
  type = 'text',
  description,
  isRequired,
  errorMessage,
}: TextCampoProps) {
  return (
    <FormField
      name={name}
      label={label}
      description={description}
      isRequired={isRequired}
      errorMessage={errorMessage}
    >
      <Input
        type={type}
        value={value}
        onChange={(evento) => onChange(evento.target.value)}
      />
    </FormField>
  );
}

export function UsuarioFormModal({
  isOpen,
  onOpenChange,
  modo,
  usuario,
  isSubmitting = false,
  errores = {},
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() => valoresIniciales(usuario));
  const [locales, setLocales] = useState<Record<string, string>>({});

  const esAlta = modo === 'alta';
  // Un rol por cada profesion tildada: cada una lleva su propia matricula.
  const rolesProfesionales = values.roles.filter(esRolProfesional);

  // Primero el error local (validacion del formulario), si no el del server.
  const error = (campo: string): string | undefined =>
    locales[campo] ?? errores[campo];

  function limpiarError(campo: string) {
    setLocales((prev) => {
      if (!prev[campo]) return prev;
      const siguiente = { ...prev };
      delete siguiente[campo];
      return siguiente;
    });
  }

  const set = <K extends keyof Values>(campo: K, valor: Values[K]) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    limpiarError(campo);
  };

  const alternarRol = (rol: RolAsignable) => {
    setValues((prev) => ({
      ...prev,
      roles: prev.roles.includes(rol)
        ? prev.roles.filter((item) => item !== rol)
        : [...prev.roles, rol],
    }));
    limpiarError('roles');
  };

  function validar(): Record<string, string> {
    const found: Record<string, string> = {};
    const email = values.email.trim();

    if (!values.nombre.trim()) found.nombre = 'Ingresá el nombre.';
    if (!values.apellido.trim()) found.apellido = 'Ingresá el apellido.';

    if (esAlta) {
      const documento = values.numeroDocumento.trim();
      if (!documento) {
        found.numeroDocumento = 'Ingresá el número de documento.';
      } else if (!/^\d+$/.test(documento)) {
        found.numeroDocumento = 'El documento debe ser numérico.';
      }
      if (!values.sexo) found.sexo = 'Seleccioná un sexo válido.';
      if (!email) {
        found.email = 'Ingresá el email.';
      } else if (!EMAIL_RE.test(email)) {
        found.email = 'Email inválido.';
      }
      if (values.password.length < 6) {
        found.password = 'Mínimo 6 caracteres.';
      }
      if (values.password !== values.passwordConfirmacion) {
        found.passwordConfirmacion = 'Las contraseñas no coinciden.';
      }
      if (values.roles.length === 0) {
        found.roles = 'Seleccioná al menos un rol.';
      }
      for (const rol of rolesProfesionales) {
        if (!(values.matriculas[rol] ?? '').trim()) {
          found[`matriculas.${rol}`] =
            `Ingresá la matrícula de ${ETIQUETAS_ROL[rol].toLowerCase()}.`;
        }
      }
    } else if (email && !EMAIL_RE.test(email)) {
      found.email = 'Email inválido.';
    }

    return found;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const found = validar();
    setLocales(found);
    if (Object.keys(found).length > 0) return;

    if (esAlta) {
      // Solo las matriculas de las profesiones tildadas; la validacion ya
      // garantiza que cada una tenga valor.
      const matriculas: Partial<Record<RolProfesional, string>> = {};
      for (const rol of rolesProfesionales) {
        matriculas[rol] = (values.matriculas[rol] ?? '').trim();
      }

      onSubmit({
        modo: 'alta',
        data: {
          nombre: values.nombre.trim(),
          apellido: values.apellido.trim(),
          numeroDocumento: values.numeroDocumento.trim(),
          fechaNacimiento: sinEspacios(values.fechaNacimiento),
          sexo: values.sexo as Sexo,
          telefono: sinEspacios(values.telefono),
          email: values.email.trim(),
          domicilio: sinEspacios(values.domicilio),
          password: values.password,
          passwordConfirmacion: values.passwordConfirmacion,
          roles: values.roles,
          matriculas: rolesProfesionales.length > 0 ? matriculas : undefined,
        },
      });
      return;
    }

    onSubmit({
      modo: 'edicion',
      // Solo lo que el formulario puede precargar. `GET /usuarios/:id` no
      // devuelve telefono ni domicilio, asi que mandarlos vacios los borraria.
      data: {
        nombre: values.nombre.trim(),
        apellido: values.apellido.trim(),
        email: values.email.trim(),
      },
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={esAlta ? 'Nuevo usuario' : 'Editar usuario'}
      description={
        esAlta
          ? 'Datos de la persona, credenciales y roles del hospital.'
          : `Actualizá los datos de ${usuario?.nombre ?? ''} ${usuario?.apellido ?? ''}.`
      }
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel={esAlta ? 'Crear usuario' : 'Guardar cambios'}
    >
      {/* `noValidate`: sin esto la validacion nativa del navegador bloquea el
          submit antes de que corra `handleSubmit`, y los mensajes de `validar()`
          nunca se ven. */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextCampo
            name="nombre"
            label="Nombre"
            value={values.nombre}
            onChange={(valor) => set('nombre', valor)}
            isRequired
            errorMessage={error('nombre')}
          />
          <TextCampo
            name="apellido"
            label="Apellido"
            value={values.apellido}
            onChange={(valor) => set('apellido', valor)}
            isRequired
            errorMessage={error('apellido')}
          />
        </div>

        {esAlta ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextCampo
                name="numeroDocumento"
                label="Número de documento"
                value={values.numeroDocumento}
                onChange={(valor) => set('numeroDocumento', valor)}
                isRequired
                errorMessage={error('numeroDocumento')}
              />
              <TextCampo
                name="fechaNacimiento"
                label="Fecha de nacimiento"
                type="date"
                value={values.fechaNacimiento}
                onChange={(valor) => set('fechaNacimiento', valor)}
              />
            </div>

            <Select
              name="sexo"
              label="Sexo"
              value={values.sexo}
              onChange={(valor) => set('sexo', valor as Sexo)}
              placeholder="Seleccioná un sexo"
              errorMessage={error('sexo')}
              options={SEXOS.map((sexo) => ({ value: sexo, label: sexo }))}
            />

            <TextCampo
              name="email"
              label="Email"
              type="email"
              value={values.email}
              onChange={(valor) => set('email', valor)}
              isRequired
              errorMessage={error('email')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <TextCampo
                name="telefono"
                label="Teléfono"
                value={values.telefono}
                onChange={(valor) => set('telefono', valor)}
              />
              <TextCampo
                name="domicilio"
                label="Domicilio"
                value={values.domicilio}
                onChange={(valor) => set('domicilio', valor)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextCampo
                name="password"
                label="Contraseña"
                type="password"
                value={values.password}
                onChange={(valor) => set('password', valor)}
                isRequired
                errorMessage={error('password')}
              />
              <TextCampo
                name="passwordConfirmacion"
                label="Confirmar contraseña"
                type="password"
                value={values.passwordConfirmacion}
                onChange={(valor) => set('passwordConfirmacion', valor)}
                isRequired
                errorMessage={error('passwordConfirmacion')}
              />
            </div>

            <fieldset>
              <legend className="text-sm font-medium">Roles</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {ROLES_ASIGNABLES.map((rol) => {
                  const seleccionado = values.roles.includes(rol);
                  return (
                    <Button
                      key={rol}
                      type="button"
                      size="sm"
                      variant={seleccionado ? 'primary' : 'outline'}
                      onPress={() => alternarRol(rol)}
                      aria-pressed={seleccionado}
                    >
                      {ETIQUETAS_ROL[rol]}
                    </Button>
                  );
                })}
              </div>
              {error('roles') ? (
                <p role="alert" className="mt-1 text-sm text-red-600">
                  {error('roles')}
                </p>
              ) : null}
            </fieldset>

            {rolesProfesionales.map((rol) => (
              <TextCampo
                key={rol}
                name={`matriculas.${rol}`}
                label={`Matrícula de ${ETIQUETAS_ROL[rol]}`}
                value={values.matriculas[rol] ?? ''}
                onChange={(valor) => {
                  set('matriculas', { ...values.matriculas, [rol]: valor });
                  limpiarError(`matriculas.${rol}`);
                }}
                isRequired
                errorMessage={error(`matriculas.${rol}`)}
              />
            ))}
          </>
        ) : (
          <>
            <TextCampo
              name="email"
              label="Email"
              type="email"
              value={values.email}
              onChange={(valor) => set('email', valor)}
              errorMessage={error('email')}
            />

            <p className="text-sm text-primary-dark/60">
              Telefono y domicilio se cargan en el alta y no se editan desde
              aca.
            </p>
          </>
        )}
      </form>
    </Modal>
  );
}
