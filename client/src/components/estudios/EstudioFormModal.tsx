import { Input, TextArea } from '@heroui/react';
import { FileText, Paperclip, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { formatearFechaHora } from '@/lib/formatos';
import type {
  ActualizarEstudioRequest,
  AdjuntoEstudio,
  CondicionEstudio,
  CrearEstudioRequest,
  EstudioDetalle,
} from '@/types/estudio';

const MAX_ARCHIVOS = 10;
const MAX_BYTES_ARCHIVO = 20 * 1024 * 1024;
const MAX_BYTES_ESTUDIO = 50 * 1024 * 1024;
const MIMES = ['application/pdf', 'image/jpeg', 'image/png'];

export type ResultadoEstudioForm =
  | { modo: 'alta'; payload: CrearEstudioRequest }
  | { modo: 'edicion'; payload: ActualizarEstudioRequest };

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  modo: 'alta' | 'edicion';
  estudio?: EstudioDetalle | null;
  condiciones: CondicionEstudio[];
  isLoadingCondiciones?: boolean;
  isSubmitting?: boolean;
  errorMessage?: string;
  onSubmit: (resultado: ResultadoEstudioForm) => void;
};

function tamanoTotal(archivos: Array<{ tamano?: number; size?: number }>) {
  return archivos.reduce(
    (suma, archivo) => suma + (archivo.tamano ?? archivo.size ?? 0),
    0,
  );
}

function archivoValido(archivo: File): string | undefined {
  if (!MIMES.includes(archivo.type)) {
    return `${archivo.name}: solo se permiten PDF, JPG o PNG.`;
  }
  if (archivo.size > MAX_BYTES_ARCHIVO) {
    return `${archivo.name}: supera los 20 MB.`;
  }
  return undefined;
}

function nombreDe(archivo: AdjuntoEstudio): string {
  return archivo.nombreOriginal;
}

export function EstudioFormModal({
  isOpen,
  onOpenChange,
  modo,
  estudio,
  condiciones,
  isLoadingCondiciones = false,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const esAlta = modo === 'alta';

  const [descripcion, setDescripcion] = useState(
    () => estudio?.descripcion ?? '',
  );
  const [fechaEstudio, setFechaEstudio] = useState(
    () => estudio?.fechaEstudio ?? '',
  );
  const [observaciones, setObservaciones] = useState(
    () => estudio?.observaciones ?? '',
  );
  const [seleccionadas, setSeleccionadas] = useState<string[]>(
    () => estudio?.condiciones.map((condicion) => condicion.id) ?? [],
  );
  const [eliminadas, setEliminadas] = useState<string[]>([]);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [errorLocal, setErrorLocal] = useState<string | undefined>();

  const adjuntosActivos = esAlta
    ? []
    : (estudio?.adjuntos ?? []).filter(
        (adjunto) => !eliminadas.includes(adjunto.id),
      );
  const cantidadFinal = adjuntosActivos.length + archivos.length;
  const bytesFinal = tamanoTotal(adjuntosActivos) + tamanoTotal(archivos);

  function alternarCondicion(id: string) {
    setSeleccionadas((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setErrorLocal(undefined);
  }

  function alternarEliminado(id: string) {
    setEliminadas((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setErrorLocal(undefined);
  }

  function elegirArchivos(lista: FileList | null) {
    const nuevos = Array.from(lista ?? []);
    if (nuevos.length === 0) return;

    const error = nuevos.map(archivoValido).find(Boolean);
    if (error) {
      setErrorLocal(error);
      return;
    }

    const cantidad = cantidadFinal + nuevos.length;
    if (cantidad > MAX_ARCHIVOS) {
      setErrorLocal(`Un estudio puede tener hasta ${MAX_ARCHIVOS} archivos.`);
      return;
    }
    const bytes = bytesFinal + tamanoTotal(nuevos);
    if (bytes > MAX_BYTES_ESTUDIO) {
      setErrorLocal('El estudio no puede superar los 50 MB en total.');
      return;
    }

    setArchivos((prev) => [...prev, ...nuevos]);
    setErrorLocal(undefined);
  }

  function quitarArchivo(indice: number) {
    setArchivos((prev) => prev.filter((_, posicion) => posicion !== indice));
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    if (!descripcion.trim()) {
      setErrorLocal('Ingresá la descripción del estudio.');
      return;
    }
    if (seleccionadas.length === 0) {
      setErrorLocal('Seleccioná al menos una condición.');
      return;
    }
    if (archivos.length === 0 && adjuntosActivos.length === 0) {
      setErrorLocal('Adjuntá al menos un archivo.');
      return;
    }
    if (bytesFinal > MAX_BYTES_ESTUDIO) {
      setErrorLocal('El estudio no puede superar los 50 MB en total.');
      return;
    }

    const base = {
      descripcion: descripcion.trim(),
      fechaEstudio: fechaEstudio || null,
      observaciones: observaciones.trim() || null,
      idCondiciones: seleccionadas,
    };

    if (esAlta) {
      onSubmit({
        modo: 'alta',
        payload: { ...base, archivos },
      });
      return;
    }

    onSubmit({
      modo: 'edicion',
      payload: {
        ...base,
        idsAdjuntosEliminar: eliminadas,
        archivos,
      },
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={esAlta ? 'Subir un estudio' : 'Editar estudio'}
      description={
        esAlta
          ? 'PDF, JPG o PNG. Hasta 10 archivos y 50 MB por estudio.'
          : 'Solo podés editar mientras el estudio está pendiente.'
      }
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel={esAlta ? 'Enviar estudio' : 'Guardar cambios'}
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
        {errorLocal ? (
          <p role="alert" className="text-sm text-red-600">
            {errorLocal}
          </p>
        ) : null}

        <FormField name="descripcion" label="Descripción" isRequired>
          <Input
            value={descripcion}
            onChange={(evento) => setDescripcion(evento.target.value)}
            placeholder="Ej. Hemograma completo"
          />
        </FormField>

        <FormField
          name="fechaEstudio"
          label="Fecha del estudio"
          description="Opcional: cuándo te lo realizaste."
        >
          <Input
            type="date"
            value={fechaEstudio}
            onChange={(evento) => setFechaEstudio(evento.target.value)}
          />
        </FormField>

        <FormField
          name="observaciones"
          label="Datos adicionales"
          description="Opcional: profesional, institución o contexto."
        >
          <TextArea
            value={observaciones}
            onChange={(evento) => setObservaciones(evento.target.value)}
            rows={3}
            maxLength={2000}
          />
        </FormField>

        <div>
          <p className="mb-2 text-sm font-medium">
            Condiciones relacionadas <span className="text-red-600">*</span>
          </p>
          {isLoadingCondiciones ? (
            <p className="text-sm text-primary-dark/60">Cargando…</p>
          ) : condiciones.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              No hay condiciones activas en el catálogo.
            </p>
          ) : (
            <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {condiciones.map((condicion) => (
                <label
                  key={condicion.id}
                  className="hover:bg-primary/5 flex cursor-pointer items-start gap-2 rounded-md p-1.5 text-sm"
                >
                  <input
                    type="checkbox"
                    className="accent-primary mt-0.5 size-4"
                    checked={seleccionadas.includes(condicion.id)}
                    onChange={() => alternarCondicion(condicion.id)}
                  />
                  <span>
                    {condicion.nombre}
                    {condicion.tipo ? (
                      <span className="text-primary-dark/50">
                        {' '}
                        · {condicion.tipo}
                      </span>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {!esAlta && (estudio?.adjuntos.length ?? 0) > 0 ? (
          <div>
            <p className="mb-2 text-sm font-medium">Archivos actuales</p>
            <ul className="space-y-1">
              {estudio?.adjuntos.map((adjunto) => {
                const eliminado = eliminadas.includes(adjunto.id);
                return (
                  <li
                    key={adjunto.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border px-2 py-1.5 text-sm"
                  >
                    <span
                      className={
                        eliminado
                          ? 'text-primary-dark/40 line-through'
                          : 'text-primary-dark/80'
                      }
                    >
                      {nombreDe(adjunto)}
                    </span>
                    <button
                      type="button"
                      onClick={() => alternarEliminado(adjunto.id)}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      {eliminado ? 'Conservar' : 'Quitar'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div>
          <p className="mb-2 text-sm font-medium">
            {esAlta ? 'Archivos' : 'Agregar archivos'}
          </p>
          <label className="border-primary/40 bg-primary/5 text-primary hover:bg-primary/10 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-3 text-sm font-medium">
            <Paperclip className="size-4" aria-hidden="true" />
            Elegir PDF, JPG o PNG
            <input
              type="file"
              className="hidden"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(evento) => {
                elegirArchivos(evento.target.files);
                evento.target.value = '';
              }}
            />
          </label>

          {archivos.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {archivos.map((archivo, indice) => (
                <li
                  key={`${archivo.name}-${indice}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-2 py-1.5 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText
                      className="text-primary size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{archivo.name}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => quitarArchivo(indice)}
                    className="text-red-600"
                    aria-label={`Quitar ${archivo.name}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <p className="mt-2 text-xs text-primary-dark/50">
            {cantidadFinal} de {MAX_ARCHIVOS} archivos ·{' '}
            {(bytesFinal / (1024 * 1024)).toFixed(1)} de 50 MB
          </p>
        </div>

        {!esAlta && estudio?.historial.length ? (
          <div className="rounded-lg border border-border bg-slate-50 p-3">
            <p className="text-sm font-medium">Historial de estados</p>
            <ul className="mt-1 space-y-1 text-xs text-primary-dark/70">
              {estudio.historial.map((item) => (
                <li key={item.numero}>
                  {formatearFechaHora(item.fecha)} ·{' '}
                  {item.estado.replace('_', ' ')}
                  {item.observacion ? ` · ${item.observacion}` : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
