import { Input, TextArea } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { AlertasRecetaBox } from '@/components/recetas/AlertasRecetaBox';
import { useRegistrarFormularioIA } from '@/context/ia-formularios';
import { FarmacoSelect } from '@/components/farmacia/FarmacoSelect';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type { FarmacoListado } from '@/types/farmaco';
import type {
  ActualizarRecetaRequest,
  AlertasReceta,
  CrearRecetaRequest,
} from '@/types/receta';

export type RecetaFormData = {
  idFarmaco: string;
  unidades: string;
  dosis: string;
  descripcion: string;
  fechaVencimiento: string;
};

type RecetaEditable = {
  idFarmaco: string;
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** `crear` emite; `editar` modifica una receta propia ya existente. */
  modo?: 'crear' | 'editar';
  /** Valores iniciales cuando `modo = 'editar'`. */
  receta?: RecetaEditable | null;
  /** Paciente elegido para la receta. */
  paciente: { idPersona: string; nombre: string; apellido: string } | null;
  /** Médico que firma (personaId de la sesión). */
  idPersonaMedico: string | null;
  hospitalId: string;
  farmacos: FarmacoListado[];
  busqueda: string;
  onBusqueda: (valor: string) => void;
  paginaFarmacos: number;
  totalPaginasFarmacos: number;
  onPaginaFarmacos: (pagina: number) => void;
  isLoadingFarmacos?: boolean;
  isSubmitting: boolean;
  errorMessage?: string;
  errores?: Record<string, string>;
  /** Alertas calculadas por el server para el fármaco elegido. */
  alertas?: AlertasReceta | null;
  isLoadingAlertas?: boolean;
  isErrorAlertas?: boolean;
  /** Notifica el fármaco elegido para disparar la consulta de alertas. */
  onFarmacoChange?: (idFarmaco: string) => void;
  onSubmit: (payload: CrearRecetaRequest) => void;
  /** Obligatorio cuando `modo = 'editar'`. */
  onSubmitEdicion?: (payload: ActualizarRecetaRequest) => void;
  /** Sobrescribe el título del modal (útil para borradores en consulta). */
  titulo?: string;
  /** Sobrescribe la descripción del modal. */
  descripcion?: string;
  /** Sobrescribe la etiqueta del botón confirmar. */
  confirmLabel?: string;
};

function fechaMinima(): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + 1);
  return fecha.toISOString().slice(0, 10);
}

function valorInicial(receta: RecetaEditable | null | undefined) {
  return {
    idFarmaco: receta?.idFarmaco ?? '',
    unidades: receta?.unidades != null ? String(receta.unidades) : '',
    dosis: receta?.dosis ?? '',
    descripcion: receta?.descripcion ?? '',
    fechaVencimiento: receta?.fechaVencimiento ?? '',
  };
}

/** Formulario de emisión/edición de receta (médico). Presentacional. */
export function RecetaForm({
  isOpen,
  onOpenChange,
  modo = 'crear',
  receta = null,
  paciente,
  idPersonaMedico,
  hospitalId,
  farmacos,
  busqueda,
  onBusqueda,
  paginaFarmacos,
  totalPaginasFarmacos,
  onPaginaFarmacos,
  isLoadingFarmacos = false,
  isSubmitting,
  errorMessage,
  errores,
  alertas = null,
  isLoadingAlertas = false,
  isErrorAlertas = false,
  onFarmacoChange,
  onSubmit,
  onSubmitEdicion,
  titulo,
  descripcion: descripcionModal,
  confirmLabel,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const esEdicion = modo === 'editar';
  const inicial = valorInicial(esEdicion ? receta : null);

  const [idFarmaco, setIdFarmaco] = useState(inicial.idFarmaco);
  const [unidades, setUnidades] = useState(inicial.unidades);
  const [dosis, setDosis] = useState(inicial.dosis);
  const [descripcion, setDescripcion] = useState(inicial.descripcion);
  const [fechaVencimiento, setFechaVencimiento] = useState(
    inicial.fechaVencimiento,
  );

  useRegistrarFormularioIA(
    'receta',
    isOpen && !esEdicion,
    (valores) => {
      if (valores.unidades !== undefined) setUnidades(valores.unidades);
      if (valores.dosis !== undefined) setDosis(valores.dosis);
      if (valores.descripcion !== undefined)
        setDescripcion(valores.descripcion);
      if (valores.fechaVencimiento !== undefined) {
        setFechaVencimiento(valores.fechaVencimiento);
      }
    },
    {
      clave: JSON.stringify({
        idFarmaco,
        unidades,
        dosis,
        descripcion,
        fechaVencimiento,
        paciente: paciente?.idPersona ?? null,
        medico: idPersonaMedico,
      }),
      estado: () => {
        const faltan: string[] = [];
        // El paciente y el fármaco reales los elige siempre el usuario.
        if (!paciente) faltan.push('idPaciente');
        if (!idPersonaMedico) faltan.push('idPersonaMedico');
        if (!idFarmaco) faltan.push('idFarmaco');
        return {
          paso: 'datos',
          valores: {
            unidades,
            dosis,
            descripcion,
            fechaVencimiento,
          },
          faltan,
          accionesDisponibles: ['confirmar'],
        };
      },
      ejecutar: (accion) => {
        if (accion !== 'confirmar' || esEdicion) return false;
        formRef.current?.requestSubmit();
        return true;
      },
    },
  );

  // En alta, cambiar de paciente no debe arrastrar datos. En edición el padre
  // controla el remonte con `key`; acá solo reseteamos al cerrar.
  const pacienteActual = paciente?.idPersona ?? null;
  const [pacientePrevio, setPacientePrevio] = useState(pacienteActual);
  if (!esEdicion && pacienteActual !== pacientePrevio) {
    setPacientePrevio(pacienteActual);
    setIdFarmaco('');
    setUnidades('');
    setDosis('');
    setDescripcion('');
    setFechaVencimiento('');
  }

  function resetear() {
    const valores = valorInicial(esEdicion ? receta : null);
    setIdFarmaco(valores.idFarmaco);
    setUnidades(valores.unidades);
    setDosis(valores.dosis);
    setDescripcion(valores.descripcion);
    setFechaVencimiento(valores.fechaVencimiento);
  }

  function cambiarFarmaco(nuevo: string) {
    setIdFarmaco(nuevo);
    onFarmacoChange?.(nuevo);
  }

  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      resetear();
      onFarmacoChange?.('');
    }
    onOpenChange(abierto);
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!hospitalId) return;

    const unidadesNum = unidades.trim() === '' ? null : Number(unidades);

    if (esEdicion) {
      if (!idFarmaco) return;
      onSubmitEdicion?.({
        hospitalId,
        idFarmaco,
        unidades: unidadesNum,
        dosis: dosis.trim() || null,
        descripcion: descripcion.trim() || null,
        fechaVencimiento: fechaVencimiento.trim() || null,
      });
      return;
    }

    if (!paciente || !idPersonaMedico || !idFarmaco) return;

    onSubmit({
      hospitalId,
      idPaciente: paciente.idPersona,
      idPersona: idPersonaMedico,
      idFarmaco,
      unidades: unidadesNum,
      dosis: dosis.trim() || null,
      descripcion: descripcion.trim() || null,
      fechaVencimiento: fechaVencimiento.trim() || null,
    });
  }

  const pacienteLabel = paciente
    ? `${paciente.apellido}, ${paciente.nombre}`
    : 'Sin paciente elegido';

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title={titulo ?? (esEdicion ? 'Editar receta' : 'Emitir receta')}
      description={
        descripcionModal ??
        (esEdicion
          ? 'Actualizá el fármaco o las indicaciones de la receta.'
          : `Paciente: ${pacienteLabel}`)
      }
      confirmLabel={
        confirmLabel ?? (esEdicion ? 'Guardar cambios' : 'Emitir receta')
      }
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

        <FarmacoSelect
          label="Fármaco *"
          farmacos={farmacos}
          value={idFarmaco}
          onChange={cambiarFarmaco}
          busqueda={busqueda}
          onBusqueda={onBusqueda}
          pagina={paginaFarmacos}
          totalPaginas={totalPaginasFarmacos}
          onPagina={onPaginaFarmacos}
          isLoading={isLoadingFarmacos}
          placeholder="Buscar fármaco por nombre…"
          errorMessage={errores?.idFarmaco}
        />

        <AlertasRecetaBox
          alertas={alertas}
          isLoading={isLoadingAlertas}
          isError={isErrorAlertas}
          tieneFarmaco={Boolean(idFarmaco)}
        />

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

        {!esEdicion && !paciente ? (
          <p className="text-sm text-red-600" role="alert">
            Elegí un paciente antes de emitir la receta.
          </p>
        ) : !esEdicion && !idPersonaMedico ? (
          <p className="text-sm text-red-600" role="alert">
            No se pudo identificar al médico en la sesión activa.
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
