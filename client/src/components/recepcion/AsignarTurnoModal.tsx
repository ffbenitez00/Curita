import { Button, Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { formatearFechaLarga, rangoHorario } from '@/lib/turnos';
import type { CrearPersonaRequest, Paciente, Sexo } from '@/types/paciente';
import type { TurnoListado } from '@/types/turno';

type Modo = 'registrado' | 'nuevo';

type Values = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  sexo: Sexo | '';
  telefono: string;
  email: string;
};

const OPCIONES_SEXO: { value: Sexo; label: string }[] = [
  { value: 'Masculino', label: 'Masculino' },
  { value: 'Femenino', label: 'Femenino' },
  { value: 'Otro', label: 'Otro' },
];

const VALORES_INICIALES: Values = {
  nombre: '',
  apellido: '',
  numeroDocumento: '',
  sexo: '',
  telefono: '',
  email: '',
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Turno libre sobre el que se asigna. */
  turno: TurnoListado | null;
  busqueda: string;
  onBuscar: (q: string) => void;
  pacientes: Paciente[];
  buscandoPacientes: boolean;
  /** Alta rápida de persona sin usuario; devuelve el `idPersona`. */
  onCrearPersona?: (
    payload: CrearPersonaRequest,
  ) => Promise<{ idPersona: string } | null>;
  onAsignar: (idPaciente: string) => void;
  isSubmitting: boolean;
  errorMessage?: string;
  titulo?: string;
  /** Recepción permite el alta acá; Turnos deriva el alta al panel de Pacientes. */
  permitirAltaPersona?: boolean;
  /** Acción para registrar la ficha cuando el DNI no devuelve resultados. */
  onRegistrarPaciente?: () => void;
};

/**
 * Asignación manual de un turno libre a un paciente registrado o a una persona
 * nueva (alta previa sin usuario). El `hospitalId` lo agrega la página.
 */
export function AsignarTurnoModal({
  isOpen,
  onOpenChange,
  turno,
  busqueda,
  onBuscar,
  pacientes,
  buscandoPacientes,
  onCrearPersona,
  onAsignar,
  isSubmitting,
  errorMessage,
  titulo = 'Asignar turno',
  permitirAltaPersona = true,
  onRegistrarPaciente,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [modo, setModo] = useState<Modo>('registrado');
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [values, setValues] = useState<Values>(VALORES_INICIALES);
  const [errores, setErrores] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  function validar(): CrearPersonaRequest | null {
    const errores_: Partial<Record<keyof Values, string>> = {};

    if (!values.nombre.trim()) errores_.nombre = 'Ingresá el nombre.';
    if (!values.apellido.trim()) errores_.apellido = 'Ingresá el apellido.';

    const numeroDocumento = Number(values.numeroDocumento);
    if (
      !values.numeroDocumento.trim() ||
      !Number.isInteger(numeroDocumento) ||
      numeroDocumento <= 0
    ) {
      errores_.numeroDocumento = 'Ingresá un documento válido.';
    }

    if (!values.sexo) errores_.sexo = 'Seleccioná el sexo.';

    const telefono = values.telefono.trim();
    const email = values.email.trim();
    if (!telefono && !email) {
      errores_.telefono = 'Ingresá un teléfono o un email.';
    }

    setErrores(errores_);
    if (Object.keys(errores_).length > 0) return null;

    return {
      nombre: values.nombre.trim(),
      apellido: values.apellido.trim(),
      numeroDocumento,
      sexo: values.sexo as Sexo,
      telefono: telefono || null,
      email: email || null,
    };
  }

  async function confirmarNuevo() {
    if (!permitirAltaPersona || !onCrearPersona) return;
    const payload = validar();
    if (!payload) return;
    const creada = await onCrearPersona(payload);
    if (creada) {
      onAsignar(creada.idPersona);
    }
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (modo === 'registrado') {
      if (seleccionado) onAsignar(seleccionado);
      return;
    }
    void confirmarNuevo();
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={titulo}
      description={
        turno
          ? `${formatearFechaLarga(turno.fecha)} · ${rangoHorario(
              turno.horaInicio,
              turno.horaFin,
            )} · ${turno.medicoApellido}, ${turno.medicoNombre}`
          : undefined
      }
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel="Asignar turno"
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

        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={modo === 'registrado' ? 'primary' : 'secondary'}
            onPress={() => setModo('registrado')}
          >
            Paciente registrado
          </Button>
          {permitirAltaPersona ? (
            <Button
              type="button"
              size="sm"
              variant={modo === 'nuevo' ? 'primary' : 'secondary'}
              onPress={() => setModo('nuevo')}
            >
              Persona nueva
            </Button>
          ) : null}
        </div>

        {modo === 'registrado' ? (
          <div className="space-y-3">
            <SearchField
              value={busqueda}
              onChange={onBuscar}
              onSearch={onBuscar}
              placeholder="Buscar por DNI, nombre o apellido..."
              isLoading={buscandoPacientes}
            />

            {pacientes.length === 0 ? (
              <div className="space-y-2 rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-primary-dark/60">
                <p>
                  {busqueda
                    ? 'Sin resultados para la búsqueda.'
                    : 'Escribí un DNI para buscar al paciente.'}
                </p>
                {busqueda && onRegistrarPaciente ? (
                  <>
                    <p>
                      No encontramos una ficha con ese documento. Registrá al
                      paciente desde el panel de Pacientes y volvé a intentar.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onPress={onRegistrarPaciente}
                    >
                      Ir a Pacientes
                    </Button>
                  </>
                ) : null}
              </div>
            ) : (
              <ul className="max-h-64 space-y-2 overflow-y-auto">
                {pacientes.map((paciente) => {
                  const activo = seleccionado === paciente.idPersona;
                  return (
                    <li key={paciente.idPersona}>
                      <button
                        type="button"
                        onClick={() => setSeleccionado(paciente.idPersona)}
                        className={`w-full rounded-lg border p-3 text-left transition-colors ${
                          activo
                            ? 'border-primary-dark/40 bg-pale-grey/60 ring-1 ring-primary-dark/20'
                            : 'border-border bg-pure-white hover:bg-pale-grey/40'
                        }`}
                      >
                        <span className="block text-sm font-medium">
                          {paciente.apellido}, {paciente.nombre}
                        </span>
                        <span className="block text-xs text-primary-dark/60">
                          DNI {paciente.numeroDocumento}
                          {paciente.obraSocial
                            ? ` · ${paciente.obraSocial}`
                            : ''}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-4">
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
                  onChange={(evento) =>
                    set('numeroDocumento', evento.target.value)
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
                description="Teléfono o email, al menos uno."
                errorMessage={errores.telefono}
              >
                <Input
                  value={values.telefono}
                  onChange={(evento) => set('telefono', evento.target.value)}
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
                  onChange={(evento) => set('email', evento.target.value)}
                />
              </FormField>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
