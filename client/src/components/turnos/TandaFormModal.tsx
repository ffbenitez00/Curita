import { Input } from '@heroui/react';
import { useMemo, useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import {
  contarDias,
  diaSemanaIso,
  DURACIONES_TURNO_MINUTOS,
  ETIQUETAS_DIA_SEMANA,
  generarRango,
  hoyGmt3,
  normalizarHora,
  sumarDias,
  sumarMinutosAHora,
  turnoEnPasado,
} from '@/lib/turnos';
import type { Consultorio, CrearTandaRequest } from '@/types/turno';

export type MedicoTanda = {
  idPersona: string;
  nombre: string;
  apellido: string;
  especialidadIds: string[];
};

export type EspecialidadTanda = { id: string; nombre: string };

/** El `hospitalId` lo agrega la pagina: el formulario no conoce el ambito. */
export type TandaFormPayload = Omit<CrearTandaRequest, 'hospitalId'>;

type Values = {
  idPersona: string;
  idEspecialidad: string;
  desde: string;
  hasta: string;
  diasSemana: number[];
  horaInicio: string;
  duracionTurnos: string;
  cantidadTurnos: string;
  idConsultorio: string;
  publicarInmediatamente: boolean;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  medicos: MedicoTanda[];
  especialidades: EspecialidadTanda[];
  consultorios: Consultorio[];
  cargandoMedicos?: boolean;
  isSubmitting?: boolean;
  errorMessage?: string;
  erroresCampo?: Record<string, string>;
  onSubmit: (payload: TandaFormPayload) => void;
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TURNOS = 1000;
const MAX_DIAS = 31;

function valoresIniciales(): Values {
  const hoy = hoyGmt3();
  return {
    idPersona: '',
    idEspecialidad: '',
    desde: hoy,
    hasta: sumarDias(hoy, 6),
    diasSemana: [1, 2, 3, 4, 5],
    horaInicio: '09:00',
    duracionTurnos: '30',
    cantidadTurnos: '6',
    idConsultorio: '',
    publicarInmediatamente: true,
  };
}

/**
 * Alta masiva de turnos: un médico habilitado en la especialidad, un rango de
 * días de la semana, una cantidad y duración de turnos y un consultorio común
 * (editable después, día por día, desde el calendario).
 *
 * La hora de fin no se pide: se calcula con `cantidad × duración`, y el
 * formulario la muestra como campo de solo lectura.
 */
export function TandaFormModal({
  isOpen,
  onOpenChange,
  medicos,
  especialidades,
  consultorios,
  cargandoMedicos = false,
  isSubmitting = false,
  errorMessage,
  erroresCampo = {},
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(valoresIniciales);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const medicoSeleccionado = medicos.find(
    (medico) => medico.idPersona === values.idPersona,
  );
  const habilitadas = medicoSeleccionado?.especialidadIds ?? [];

  const opcionesMedico = medicos.map((medico) => ({
    value: medico.idPersona,
    label: `${medico.apellido}, ${medico.nombre}`,
  }));

  const opcionesEspecialidad = especialidades
    .filter((especialidad) => habilitadas.includes(especialidad.id))
    .map((especialidad) => ({
      value: especialidad.id,
      label: especialidad.nombre,
    }));

  const opcionesConsultorio = [
    { value: '', label: 'Sin consultorio' },
    ...consultorios.map((consultorio) => ({
      value: consultorio.id,
      label: `Consultorio ${consultorio.numero}`,
    })),
  ];

  const opcionesDuracion = DURACIONES_TURNO_MINUTOS.map((minutos) => ({
    value: String(minutos),
    label: `${minutos} min`,
  }));

  const horaInicioCanonica = normalizarHora(values.horaInicio);
  const duracion = Number(values.duracionTurnos);
  const cantidad = Number(values.cantidadTurnos);
  const duracionValida = DURACIONES_TURNO_MINUTOS.some(
    (item) => item === duracion,
  );

  const horaFin =
    horaInicioCanonica &&
    duracionValida &&
    Number.isInteger(cantidad) &&
    cantidad > 0
      ? sumarMinutosAHora(horaInicioCanonica, duracion * cantidad)
      : null;

  // Resumen del alcance: sirve de confirmacion visual antes de programar.
  const resumen = useMemo(() => {
    if (!horaInicioCanonica || !horaFin || !duracionValida) return null;
    if (!Number.isInteger(cantidad) || cantidad < 1) return null;

    const fechas = generarRango(values.desde, values.hasta);
    const fechasTanda = fechas.filter((fecha) =>
      values.diasSemana.includes(diaSemanaIso(fecha)),
    );
    if (fechasTanda.length === 0) return null;

    const diasPasados = fechasTanda.filter((fecha) =>
      turnoEnPasado(fecha, horaInicioCanonica),
    ).length;

    return {
      total: fechasTanda.length * cantidad,
      duracion,
      inicio: horaInicioCanonica,
      fin: horaFin,
      dias: fechasTanda.length,
      pasados: diasPasados * cantidad,
    };
  }, [
    cantidad,
    duracion,
    duracionValida,
    horaFin,
    horaInicioCanonica,
    values.desde,
    values.hasta,
    values.diasSemana,
  ]);

  function set<K extends keyof Values>(campo: K, valor: Values[K]) {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: '' }));
  }

  function setMedico(idPersona: string) {
    setValues((prev) => {
      const medico = medicos.find((item) => item.idPersona === idPersona);
      const especialidadValida =
        medico?.especialidadIds.includes(prev.idEspecialidad) ?? false;
      return {
        ...prev,
        idPersona,
        idEspecialidad: especialidadValida ? prev.idEspecialidad : '',
      };
    });
    setErrores((prev) => ({ ...prev, idPersona: '', idEspecialidad: '' }));
  }

  function toggleDia(dia: number) {
    setValues((prev) => ({
      ...prev,
      diasSemana: prev.diasSemana.includes(dia)
        ? prev.diasSemana.filter((item) => item !== dia)
        : [...prev.diasSemana, dia].sort((a, b) => a - b),
    }));
    setErrores((prev) => ({ ...prev, diasSemana: '' }));
  }

  function validar(): TandaFormPayload | null {
    const errores_: Record<string, string> = {};

    if (!values.idPersona) errores_.idPersona = 'Elegí un médico.';
    if (!values.idEspecialidad) {
      errores_.idEspecialidad = 'Elegí una especialidad.';
    }
    if (!FECHA.test(values.desde)) errores_['dias.desde'] = 'Fecha inválida.';
    if (!FECHA.test(values.hasta)) errores_['dias.hasta'] = 'Fecha inválida.';
    if (
      FECHA.test(values.desde) &&
      FECHA.test(values.hasta) &&
      values.desde > values.hasta
    ) {
      errores_['dias.hasta'] =
        'La fecha desde no puede ser posterior a la hasta.';
    }
    if (
      FECHA.test(values.desde) &&
      FECHA.test(values.hasta) &&
      contarDias(values.desde, values.hasta) > MAX_DIAS
    ) {
      errores_['dias.hasta'] =
        `El rango no puede superar los ${MAX_DIAS} días.`;
    }
    if (values.diasSemana.length === 0) {
      errores_.diasSemana = 'Elegí al menos un día de la semana.';
    }

    const inicio = normalizarHora(values.horaInicio);
    if (!inicio) {
      errores_['franja.horaInicio'] =
        'Ingresá una hora válida en formato de 24 hs (HH:MM).';
    }

    if (!duracionValida) {
      errores_.duracionTurnos = 'Elegí la duración de cada turno.';
    }

    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 200) {
      errores_.cantidadTurnos = 'Entre 1 y 200 turnos.';
    }

    if (
      inicio &&
      duracionValida &&
      Number.isInteger(cantidad) &&
      cantidad > 0
    ) {
      const fin = sumarMinutosAHora(inicio, duracion * cantidad);
      if (!fin) {
        errores_['franja.horaFin'] =
          'La tanda no puede terminar después de las 24:00.';
      }
    }

    const fechas = generarRango(values.desde, values.hasta);
    const fechasTanda = fechas.filter((fecha) =>
      values.diasSemana.includes(diaSemanaIso(fecha)),
    );
    if (Object.keys(errores_).length === 0 && inicio) {
      if (fechasTanda.length === 0) {
        errores_.diasSemana =
          'El rango no contiene ninguno de los días elegidos.';
      } else if (fechasTanda.length * cantidad > MAX_TURNOS) {
        errores_['dias.hasta'] =
          `La tanda supera el máximo de ${MAX_TURNOS} turnos.`;
      } else {
        const futuros = fechasTanda.filter(
          (fecha) => !turnoEnPasado(fecha, inicio),
        );
        if (futuros.length === 0) {
          errores_['dias.desde'] =
            'Todos los turnos de la tanda caen en el pasado.';
        }
      }
    }

    setErrores(errores_);
    if (Object.keys(errores_).length > 0) return null;

    const fin = sumarMinutosAHora(inicio as string, duracion * cantidad);
    if (!fin) return null;

    return {
      idPersona: values.idPersona,
      idEspecialidad: values.idEspecialidad,
      idConsultorio: values.idConsultorio || null,
      dias: {
        desde: values.desde,
        hasta: values.hasta,
        diasSemana: values.diasSemana,
      },
      franja: {
        horaInicio: inicio as string,
        horaFin: fin,
      },
      cantidadTurnos: cantidad,
      publicarInmediatamente: values.publicarInmediatamente,
    };
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const payload = validar();
    if (!payload) return;
    // `hospitalId` lo completa la pagina al enviar.
    onSubmit(payload);
  }

  const mensajeCampo = (campo: string) =>
    errores[campo] || erroresCampo[campo] || undefined;

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Programar tanda de turnos"
      description="Se repiten el médico, la especialidad y el consultorio en todos los días elegidos."
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel="Programar tanda"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Select
              name="idPersona"
              label="Médico"
              value={values.idPersona}
              onChange={setMedico}
              placeholder={
                cargandoMedicos ? 'Cargando médicos…' : 'Elegí un médico'
              }
              isDisabled={cargandoMedicos}
              options={opcionesMedico}
              errorMessage={mensajeCampo('idPersona')}
            />
            {!cargandoMedicos && medicos.length === 0 ? (
              <p className="mt-1 text-xs text-primary-dark/60">
                El hospital todavía no tiene médicos activos.
              </p>
            ) : null}
          </div>

          <Select
            name="idEspecialidad"
            label="Especialidad"
            value={values.idEspecialidad}
            onChange={(valor) => set('idEspecialidad', valor)}
            placeholder={
              values.idPersona
                ? 'Elegí una especialidad'
                : 'Elegí primero un médico'
            }
            isDisabled={!values.idPersona}
            options={opcionesEspecialidad}
            errorMessage={mensajeCampo('idEspecialidad')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            name="desde"
            label="Desde"
            isRequired
            errorMessage={mensajeCampo('dias.desde')}
          >
            <Input
              type="date"
              value={values.desde}
              onChange={(evento) => set('desde', evento.target.value)}
            />
          </FormField>

          <FormField
            name="hasta"
            label="Hasta"
            isRequired
            errorMessage={mensajeCampo('dias.hasta')}
          >
            <Input
              type="date"
              value={values.hasta}
              onChange={(evento) => set('hasta', evento.target.value)}
            />
          </FormField>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Días de la semana</legend>
          <div className="flex flex-wrap gap-3">
            {ETIQUETAS_DIA_SEMANA.map((dia) => (
              <label
                key={dia.value}
                className="flex items-center gap-1.5 text-sm text-primary-dark"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary-dark"
                  checked={values.diasSemana.includes(dia.value)}
                  onChange={() => toggleDia(dia.value)}
                />
                {dia.label}
              </label>
            ))}
          </div>
          {mensajeCampo('diasSemana') ? (
            <p role="alert" className="text-sm text-red-600">
              {mensajeCampo('diasSemana')}
            </p>
          ) : null}
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <FormField
            name="cantidadTurnos"
            label="Cantidad de turnos"
            isRequired
            description="Turnos por día."
            errorMessage={mensajeCampo('cantidadTurnos')}
          >
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={200}
              value={values.cantidadTurnos}
              onChange={(evento) => set('cantidadTurnos', evento.target.value)}
            />
          </FormField>

          <Select
            name="duracionTurnos"
            label="Duración de cada turno"
            value={values.duracionTurnos}
            onChange={(valor) => set('duracionTurnos', valor)}
            options={opcionesDuracion}
            errorMessage={mensajeCampo('duracionTurnos')}
          />

          <FormField
            name="horaInicio"
            label="Hora inicio"
            isRequired
            description="Formato de 24 hs (HH:MM)."
            errorMessage={mensajeCampo('franja.horaInicio')}
          >
            <Input
              type="text"
              inputMode="numeric"
              placeholder="HH:MM"
              value={values.horaInicio}
              onChange={(evento) => set('horaInicio', evento.target.value)}
              onBlur={() => {
                const normalizada = normalizarHora(values.horaInicio);
                if (normalizada) set('horaInicio', normalizada);
              }}
            />
          </FormField>

          <FormField
            name="horaFin"
            label="Hora fin"
            description="Se calcula con la cantidad y la duración."
            errorMessage={mensajeCampo('franja.horaFin')}
          >
            <Input
              readOnly
              value={horaFin ?? ''}
              placeholder="—"
              aria-label="Hora fin calculada"
            />
          </FormField>
        </div>

        <div className="space-y-2">
          <Select
            name="idConsultorio"
            label="Consultorio"
            value={values.idConsultorio}
            onChange={(valor) => set('idConsultorio', valor)}
            options={opcionesConsultorio}
          />
          {consultorios.length === 0 ? (
            <p className="text-xs text-primary-dark/60">
              Todavía no hay consultorios. Creá uno desde la sección
              Consultorios, debajo del calendario.
            </p>
          ) : null}
        </div>

        <label className="flex items-start gap-2 text-sm text-primary-dark">
          <input
            type="checkbox"
            className="mt-0.5 size-4 shrink-0 accent-primary-dark"
            checked={values.publicarInmediatamente}
            onChange={(evento) =>
              set('publicarInmediatamente', evento.target.checked)
            }
          />
          <span>
            <span className="font-medium">Publicar los turnos al crearlos</span>
            <span className="block text-xs text-primary-dark/60">
              Si lo desactivás, la tanda queda inactiva y no la ven los
              pacientes hasta que la publiques desde el calendario.
            </span>
          </span>
        </label>

        {resumen ? (
          <div className="rounded-lg border border-border bg-pale-grey/60 p-3 text-sm text-primary-dark/80">
            <p>
              Se programarán <strong>{resumen.total}</strong> turnos de{' '}
              <strong>{resumen.duracion} min</strong> ({resumen.inicio}–
              {resumen.fin}) en {resumen.dias} día
              {resumen.dias === 1 ? '' : 's'}.
            </p>
            {!values.publicarInmediatamente ? (
              <p className="text-primary-dark/70">
                Quedarán inactivos y no serán visibles para los pacientes hasta
                que los publiques.
              </p>
            ) : null}
            {resumen.pasados > 0 ? (
              <p className="text-amber-700">
                {resumen.pasados} turno{resumen.pasados === 1 ? '' : 's'} caen
                en el pasado y se omitirán.
              </p>
            ) : null}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
