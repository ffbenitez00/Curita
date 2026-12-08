import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useDisponibilidadUsuario } from '@/hooks/useUsuarios';
import { ApiError } from '@/lib/http';
import type { Sexo } from '@/types/auth';
import type { Especialidad } from '@/types/profesional';
import {
  ETIQUETAS_ROL,
  ROLES_ASIGNABLES,
  esRolGlobal,
  esRolProfesional,
  type ActualizarUsuarioRequest,
  type CrearUsuarioRequest,
  type DisponibilidadUsuario,
  type HospitalResumen,
  type RolAsignable,
  type Usuario,
  type UsuarioDetalle,
} from '@/types/usuario';

export type ModoUsuario = 'alta' | 'edicion';

export type PayloadUsuarioForm =
  | { modo: 'alta'; data: CrearUsuarioRequest }
  | { modo: 'edicion'; data: ActualizarUsuarioRequest };

type RolItem = {
  rol: RolAsignable;
  idHospital: string;
  numeroMatricula: string;
  idEspecialidades: string[];
};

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
  roles: RolItem[];
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  modo: ModoUsuario;
  /** Ficha a editar. Solo se usa en modo `edicion`. */
  usuario?: UsuarioDetalle | Usuario | null;
  hospitales: HospitalResumen[];
  /** Hospital de la vista activa; se usa como valor inicial y para el alcance. */
  hospitalActivoId?: string | null;
  esSuperAdminGlobal?: boolean;
  /** Roles que el actor puede otorgar según su jerarquía. */
  rolesPermitidos?: RolAsignable[];
  /** Catálogo para las especialidades de MEDICO. */
  especialidades?: Especialidad[];
  isSubmitting?: boolean;
  errores?: Record<string, string>;
  aviso?: ReactNode;
  onSubmit: (payload: PayloadUsuarioForm) => void;
};

const SEXOS: Sexo[] = ['Masculino', 'Femenino', 'Otro'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function telefonoDe(usuario?: UsuarioDetalle | Usuario | null): string {
  return usuario && 'telefono' in usuario ? (usuario.telefono ?? '') : '';
}

function domicilioDe(usuario?: UsuarioDetalle | Usuario | null): string {
  return usuario && 'domicilio' in usuario ? (usuario.domicilio ?? '') : '';
}

function valoresIniciales(
  usuario: UsuarioDetalle | Usuario | null | undefined,
): Values {
  return {
    nombre: usuario?.nombre ?? '',
    apellido: usuario?.apellido ?? '',
    fechaNacimiento: usuario?.fechaNacimiento ?? '',
    sexo: usuario?.sexo ?? '',
    telefono: telefonoDe(usuario),
    email: usuario?.email ?? '',
    domicilio: domicilioDe(usuario),
    password: '',
    passwordConfirmacion: '',
    roles: [],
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
  hospitales,
  hospitalActivoId,
  esSuperAdminGlobal = false,
  rolesPermitidos = ROLES_ASIGNABLES as unknown as RolAsignable[],
  especialidades = [],
  isSubmitting = false,
  errores = {},
  aviso,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() => valoresIniciales(usuario));
  const [locales, setLocales] = useState<Record<string, string>>({});
  const [documento, setDocumento] = useState('');
  const [disponibilidad, setDisponibilidad] =
    useState<DisponibilidadUsuario | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [errorDocumento, setErrorDocumento] = useState<string | null>(null);
  const consultar = useDisponibilidadUsuario();

  const esAlta = modo === 'alta';
  const fase = !esAlta || disponibilidad ? 'datos' : 'documento';
  const cuentaBloqueada =
    disponibilidad?.estado === 'usuario_activo' ||
    disponibilidad?.estado === 'usuario_inactivo';
  const personaVinculada = disponibilidad?.estado === 'persona_sin_usuario';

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

  function alternarRol(rol: RolAsignable) {
    set(
      'roles',
      values.roles.some((item) => item.rol === rol)
        ? values.roles.filter((item) => item.rol !== rol)
        : [
            ...values.roles,
            {
              rol,
              idHospital: esSuperAdminGlobal ? '' : (hospitalActivoId ?? ''),
              numeroMatricula: '',
              idEspecialidades: [],
            },
          ],
    );
  }

  function actualizarRol(rol: RolAsignable, cambios: Partial<RolItem>) {
    set(
      'roles',
      values.roles.map((item) =>
        item.rol === rol ? { ...item, ...cambios } : item,
      ),
    );
  }

  function validarDocumento(): boolean {
    if (!/^\d+$/.test(documento.trim())) {
      setErrorDocumento('Ingresá un documento numérico.');
      return false;
    }
    setErrorDocumento(null);
    return true;
  }

  function validar(): Record<string, string> {
    const found: Record<string, string> = {};
    const email = values.email.trim();

    if (!values.nombre.trim()) found.nombre = 'Ingresá el nombre.';
    if (!values.apellido.trim()) found.apellido = 'Ingresá el apellido.';

    if (esAlta) {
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
      if (values.roles.length === 0 && !esSuperAdminGlobal) {
        found.roles = 'Seleccioná al menos un rol.';
      }
      for (const item of values.roles) {
        if (!esRolGlobal(item.rol) && !item.idHospital) {
          found[`hospital:${item.rol}`] =
            'Seleccioná un hospital para este rol.';
        }
        if (esRolProfesional(item.rol) && !item.numeroMatricula.trim()) {
          found[`matricula:${item.rol}`] = 'Ingresá el número de matrícula.';
        }
      }
    } else if (email && !EMAIL_RE.test(email)) {
      found.email = 'Email inválido.';
    }

    return found;
  }

  async function verificarDocumento() {
    setCheckError(null);
    if (!validarDocumento()) return;

    try {
      const resultado = await consultar.mutateAsync({
        numeroDocumento: documento.trim(),
        hospitalId: hospitalActivoId ?? undefined,
      });
      if (resultado.estado === 'persona_sin_usuario' && resultado.persona) {
        const persona = resultado.persona;
        setValues((prev) => ({
          ...prev,
          nombre: persona.nombre,
          apellido: persona.apellido,
          fechaNacimiento: persona.fechaNacimiento ?? '',
          sexo: persona.sexo as Sexo,
          telefono: persona.telefono ?? '',
          email: persona.email ?? '',
          domicilio: persona.domicilio ?? '',
        }));
      }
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
    if (cuentaBloqueada) return;

    const found = validar();
    setLocales(found);
    if (Object.keys(found).length > 0) return;

    if (!esAlta) {
      onSubmit({
        modo: 'edicion',
        data: {
          nombre: values.nombre.trim(),
          apellido: values.apellido.trim(),
          email: values.email.trim(),
          sexo: (values.sexo || undefined) as Sexo | undefined,
          fechaNacimiento: sinEspacios(values.fechaNacimiento) ?? null,
          telefono: values.telefono.trim(),
          domicilio: values.domicilio.trim(),
        },
      });
      return;
    }

    const roles = values.roles.map((item) => ({
      rol: item.rol,
      idHospital: esRolGlobal(item.rol)
        ? null
        : esSuperAdminGlobal
          ? item.idHospital || null
          : (hospitalActivoId ?? null),
      ...(esRolProfesional(item.rol)
        ? { numeroMatricula: item.numeroMatricula.trim() }
        : {}),
      ...(item.rol === 'MEDICO'
        ? { idEspecialidades: item.idEspecialidades }
        : {}),
    }));

    const data: CrearUsuarioRequest = {
      nombre: values.nombre.trim(),
      apellido: values.apellido.trim(),
      numeroDocumento: documento.trim(),
      fechaNacimiento: sinEspacios(values.fechaNacimiento),
      sexo: values.sexo as Sexo,
      telefono: sinEspacios(values.telefono),
      email: values.email.trim(),
      domicilio: sinEspacios(values.domicilio),
      password: values.password,
      passwordConfirmacion: values.passwordConfirmacion,
      ...(roles.length > 0 ? { roles } : {}),
      ...(personaVinculada ? { reutilizarPersona: true } : {}),
    };

    onSubmit({ modo: 'alta', data });
  }

  function cambiarDocumento() {
    setDisponibilidad(null);
    setCheckError(null);
    setErrorDocumento(null);
    setValues(valoresIniciales(usuario));
    setLocales({});
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={esAlta ? 'Nueva cuenta de usuario' : 'Editar cuenta'}
      description={
        esAlta
          ? 'El documento define si creamos la persona o vinculamos una ficha existente.'
          : `Actualizá los datos de ${usuario?.nombre ?? ''} ${usuario?.apellido ?? ''}.`
      }
      isLoading={isSubmitting || consultar.isPending}
      onConfirm={() => void confirmar()}
      confirmLabel={
        fase === 'documento'
          ? 'Verificar documento'
          : esAlta
            ? 'Crear cuenta'
            : 'Guardar cambios'
      }
      confirmDisabled={cuentaBloqueada}
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {aviso}

        {checkError ? (
          <p role="alert" className="text-sm text-red-600">
            {checkError}
          </p>
        ) : null}

        {fase === 'documento' ? (
          <TextCampo
            name="numeroDocumento"
            label="Número de documento"
            value={documento}
            onChange={(valor) => {
              setDocumento(valor);
              setErrorDocumento(null);
              setCheckError(null);
            }}
            isRequired
            description="Lo buscamos antes de pedirte los datos."
            errorMessage={errorDocumento ?? undefined}
          />
        ) : null}

        {disponibilidad ? (
          <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                {/* La cuenta manda: si ya existe, no decimos que no hay ficha
                    aunque el server haya ocultado los datos por alcance. */}
                {cuentaBloqueada ? (
                  <p>
                    {disponibilidad.estado === 'usuario_activo'
                      ? 'Ya existe una cuenta activa con este documento. Gestioná sus roles desde la tabla.'
                      : 'La cuenta está dada de baja. Reactivala desde la lista de usuarios.'}
                  </p>
                ) : (
                  <>
                    {disponibilidad.persona ? (
                      <>
                        <p className="font-medium">
                          {disponibilidad.persona.nombre}{' '}
                          {disponibilidad.persona.apellido}
                        </p>
                        <p>
                          Documento {disponibilidad.persona.numeroDocumento}
                        </p>
                      </>
                    ) : (
                      <p>No encontramos una ficha con ese documento.</p>
                    )}
                    <p className="mt-1">
                      {disponibilidad.estado === 'persona_sin_usuario'
                        ? 'La persona existe sin cuenta: completamos sus datos y creamos el acceso.'
                        : 'Completá los datos para crear la cuenta.'}
                    </p>
                  </>
                )}
              </div>
              {cuentaBloqueada ? null : (
                <button
                  type="button"
                  className="shrink-0 text-sm underline"
                  onClick={cambiarDocumento}
                >
                  Cambiar documento
                </button>
              )}
            </div>
          </div>
        ) : null}

        {fase === 'datos' && !cuentaBloqueada ? (
          <>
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
                    name="fechaNacimiento"
                    label="Fecha de nacimiento"
                    type="date"
                    value={values.fechaNacimiento}
                    onChange={(valor) => set('fechaNacimiento', valor)}
                  />
                  <Select
                    name="sexo"
                    label="Sexo"
                    value={values.sexo}
                    onChange={(valor) => set('sexo', valor as Sexo)}
                    placeholder="Seleccioná un sexo"
                    errorMessage={error('sexo')}
                    options={SEXOS.map((sexo) => ({
                      value: sexo,
                      label: sexo,
                    }))}
                  />
                </div>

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

                <fieldset className="space-y-3 rounded-lg border border-border p-3">
                  <legend className="text-sm font-medium">
                    Roles a otorgar
                  </legend>
                  <p className="text-xs text-primary-dark/60">
                    Solo podés otorgar roles de tu jerarquía o inferior. El
                    backend valida el alcance por hospital.
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {rolesPermitidos.map((rol) => (
                      <label
                        key={rol}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={values.roles.some(
                            (item) => item.rol === rol,
                          )}
                          onChange={() => alternarRol(rol)}
                        />
                        {ETIQUETAS_ROL[rol]}
                      </label>
                    ))}
                  </div>
                  {error('roles') ? (
                    <p role="alert" className="text-sm text-red-600">
                      {error('roles')}
                    </p>
                  ) : null}

                  {values.roles.map((item) => (
                    <div
                      key={item.rol}
                      className="space-y-3 rounded-md bg-primary-lighter/30 p-3"
                    >
                      <p className="text-sm font-medium">
                        {ETIQUETAS_ROL[item.rol]}
                      </p>
                      {!esRolGlobal(item.rol) ? (
                        esSuperAdminGlobal ? (
                          <Select
                            name={`hospital:${item.rol}`}
                            label="Hospital"
                            value={item.idHospital}
                            onChange={(valor) =>
                              actualizarRol(item.rol, { idHospital: valor })
                            }
                            placeholder="Seleccioná un hospital"
                            errorMessage={error(`hospital:${item.rol}`)}
                            options={hospitales.map((hospital) => ({
                              value: hospital.id,
                              label: hospital.nombre,
                            }))}
                          />
                        ) : (
                          <p className="text-sm text-primary-dark/70">
                            Hospital:{' '}
                            {hospitales.find(
                              (hospital) => hospital.id === hospitalActivoId,
                            )?.nombre ?? 'Hospital de la vista activa'}
                          </p>
                        )
                      ) : (
                        <p className="text-sm text-primary-dark/60">
                          Alcance global.
                        </p>
                      )}

                      {esRolProfesional(item.rol) ? (
                        <TextCampo
                          name={`matricula:${item.rol}`}
                          label="Número de matrícula"
                          value={item.numeroMatricula}
                          onChange={(valor) =>
                            actualizarRol(item.rol, {
                              numeroMatricula: valor,
                            })
                          }
                          isRequired
                          errorMessage={error(`matricula:${item.rol}`)}
                        />
                      ) : null}

                      {item.rol === 'MEDICO' ? (
                        <fieldset className="space-y-2">
                          <legend className="text-sm">Especialidades</legend>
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
                                    checked={item.idEspecialidades.includes(
                                      especialidad.id,
                                    )}
                                    onChange={() =>
                                      actualizarRol(item.rol, {
                                        idEspecialidades:
                                          item.idEspecialidades.includes(
                                            especialidad.id,
                                          )
                                            ? item.idEspecialidades.filter(
                                                (id) => id !== especialidad.id,
                                              )
                                            : [
                                                ...item.idEspecialidades,
                                                especialidad.id,
                                              ],
                                      })
                                    }
                                  />
                                  {especialidad.nombre}
                                </label>
                              ))}
                            </div>
                          )}
                        </fieldset>
                      ) : null}
                    </div>
                  ))}

                  {esSuperAdminGlobal && values.roles.length === 0 ? (
                    <p className="text-sm text-primary-dark/60">
                      Podés crear la cuenta sin rol y asignarlo después desde la
                      ficha.
                    </p>
                  ) : null}
                </fieldset>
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextCampo
                    name="fechaNacimiento"
                    label="Fecha de nacimiento"
                    type="date"
                    value={values.fechaNacimiento}
                    onChange={(valor) => set('fechaNacimiento', valor)}
                    errorMessage={error('fechaNacimiento')}
                  />
                  <Select
                    name="sexo"
                    label="Sexo"
                    value={values.sexo}
                    onChange={(valor) => set('sexo', valor as Sexo)}
                    placeholder="Seleccioná un sexo"
                    errorMessage={error('sexo')}
                    options={SEXOS.map((sexo) => ({
                      value: sexo,
                      label: sexo,
                    }))}
                  />
                </div>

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

                <p className="text-sm text-primary-dark/60">
                  El documento no se edita. Los roles y el alcance por hospital
                  se administran desde la ficha, separados de los datos
                  personales.
                </p>
              </>
            )}
          </>
        ) : null}
      </form>
    </Modal>
  );
}
