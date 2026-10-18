import { Input, TextArea } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FarmacoSelect } from '@/components/farmacia/FarmacoSelect';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type { FarmacoListado } from '@/types/farmaco';
import type { CrearRecetaRequest } from '@/types/receta';

export type RecetaFormData = {
  idFarmaco: string;
  unidades: string;
  dosis: string;
  descripcion: string;
  fechaVencimiento: string;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Paciente elegido para la receta. */
  paciente: { idPersona: string; nombre: string; apellido: string } | null;
  /** Médico que firma (personaId de la sesión). */
  idPersonaMedico: string | null;
  hospitalId: string;
  farmacos: FarmacoListado[];
  busqueda: string;
  onBusqueda: (valor: string) => void;
  isSubmitting: boolean;
  errorMessage?: string;
  errores?: Record<string, string>;
  onSubmit: (payload: CrearRecetaRequest) => void;
};

function fechaMinima(): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + 1);
  return fecha.toISOString().slice(0, 10);
}

/** Formulario de emisión de receta (médico). Presentacional. */
export function RecetaForm({
  isOpen,
  onOpenChange,
  paciente,
  idPersonaMedico,
  hospitalId,
  farmacos,
  busqueda,
  onBusqueda,
  isSubmitting,
  errorMessage,
  errores,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [idFarmaco, setIdFarmaco] = useState('');
  const [unidades, setUnidades] = useState('');
  const [dosis, setDosis] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');

  // Cuando cambia el paciente se limpia el formulario para no arrastrar datos
  // entre pacientes distintos. Se ajusta durante el render (patrón de React
  // para estado derivado de una prop) en vez de un efecto: así no hay
  // `setState` dentro de un efecto ni un render en cascada.
  const pacienteActual = paciente?.idPersona ?? null;
  const [pacientePrevio, setPacientePrevio] = useState(pacienteActual);
  if (pacienteActual !== pacientePrevio) {
    setPacientePrevio(pacienteActual);
    setIdFarmaco('');
    setUnidades('');
    setDosis('');
    setDescripcion('');
    setFechaVencimiento('');
  }

  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      setIdFarmaco('');
      setUnidades('');
      setDosis('');
      setDescripcion('');
      setFechaVencimiento('');
    }
    onOpenChange(abierto);
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!paciente || !idPersonaMedico || !hospitalId) return;

    const unidadesNum = unidades.trim() === '' ? null : Number(unidades);
    const payload: CrearRecetaRequest = {
      hospitalId,
      idPaciente: paciente.idPersona,
      idPersona: idPersonaMedico,
      idFarmaco,
      unidades: unidadesNum,
      dosis: dosis.trim() || null,
      descripcion: descripcion.trim() || null,
      fechaVencimiento: fechaVencimiento.trim() || null,
    };

    onSubmit(payload);
  }

  const pacienteLabel = paciente
    ? `${paciente.apellido}, ${paciente.nombre}`
    : 'Sin paciente elegido';

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title="Emitir receta"
      description={`Paciente: ${pacienteLabel}`}
      confirmLabel="Emitir receta"
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        {errorMessage ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        <FormField
          name="idFarmaco"
          label="Fármaco"
          isRequired
          errorMessage={errores?.idFarmaco}
        >
          <FarmacoSelect
            farmacos={farmacos}
            value={idFarmaco}
            onChange={setIdFarmaco}
            busqueda={busqueda}
            onBusqueda={onBusqueda}
            placeholder="Buscar fármaco por nombre…"
          />
        </FormField>

        <FormField
          name="unidades"
          label="Cantidad (unidades)"
          description="Dejar vacío para indicar tratamiento prolongado."
          errorMessage={errores?.unidades}
        >
          <Input
            type="number"
            min={1}
            value={unidades}
            onChange={(e) => setUnidades(e.target.value)}
            placeholder="ej. 20"
          />
        </FormField>

        <FormField
          name="dosis"
          label="Posología"
          description="Indicaciones de toma (p. ej. 1 comprimido cada 8 hs)."
          errorMessage={errores?.dosis}
        >
          <Input
            type="text"
            value={dosis}
            onChange={(e) => setDosis(e.target.value)}
            placeholder="1 comprimido cada 8 horas"
            maxLength={100}
          />
        </FormField>

        <FormField
          name="descripcion"
          label="Instrucciones adicionales"
          errorMessage={errores?.descripcion}
        >
          <TextArea
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Completar el tratamiento aunque haya mejoría."
            maxLength={2000}
            rows={3}
          />
        </FormField>

        <FormField
          name="fechaVencimiento"
          label="Fecha de vencimiento"
          description="Vence el día indicado (o dejar vacío)."
          errorMessage={errores?.fechaVencimiento}
        >
          <Input
            type="date"
            value={fechaVencimiento}
            onChange={(e) => setFechaVencimiento(e.target.value)}
            min={fechaMinima()}
            max="2099-12-31"
            placeholder="AAAA-MM-DD"
          />
        </FormField>

        {!paciente ? (
          <p className="text-sm text-red-600" role="alert">
            Elegí un paciente antes de emitir la receta.
          </p>
        ) : !idPersonaMedico ? (
          <p className="text-sm text-red-600" role="alert">
            No se pudo identificar al médico en la sesión activa.
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
