import { Button, Input } from '@heroui/react';
import {
  Camera,
  Download,
  FileImage,
  ImagePlus,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

import { CamaraCaptura } from '@/components/farmacia/CamaraCaptura';
import { FarmacoSelect } from '@/components/farmacia/FarmacoSelect';
import { useRegistrarFormularioIA } from '@/context/ia-formularios';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type { FarmacoListado } from '@/types/farmaco';
import type { CamposLoteExtraidos } from '@/types/ia';
import type { CrearLoteRequest, Lote } from '@/types/lote';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  hospitalId: string;
  /** Si está presente, edita los datos del lote. El fármaco no se puede cambiar. */
  lote?: Lote | null;
  /** Resultado de la búsqueda de fármacos (alimentada por la página). */
  farmacos: FarmacoListado[];
  busqueda: string;
  onBusqueda: (valor: string) => void;
  pagina: number;
  totalPaginas: number;
  onPagina: (pagina: number) => void;
  isLoading?: boolean;
  /** Fármaco precargado (ej. "Agregar lote" desde Stock/fila de fármaco). */
  farmacoPrecargado?: { id: string; label: string } | null;
  isSubmitting?: boolean;
  errorMessage?: string;
  onSubmit: (payload: CrearLoteRequest) => void;
  /** Solo se muestra con la preferencia local activada y al dar de alta. */
  iaHabilitada?: boolean;
  camposIA?: CamposLoteExtraidos | null;
  errorIA?: string | null;
  isLeyendoIA?: boolean;
  iaSinModelo?: boolean;
  onLeerImagen?: (archivo: File) => void;
  onLimpiarIA?: () => void;
};

type Values = {
  codigoLote: string;
  idFarmaco: string;
  cantidad: string;
  fechaFabricacion: string;
  fechaVencimiento: string;
};

const VACIAS: Values = {
  codigoLote: '',
  idFarmaco: '',
  cantidad: '',
  fechaFabricacion: '',
  fechaVencimiento: '',
};

export function LoteFormModal({
  isOpen,
  onOpenChange,
  hospitalId,
  lote = null,
  farmacos,
  busqueda,
  onBusqueda,
  pagina,
  totalPaginas,
  onPagina,
  isLoading = false,
  farmacoPrecargado = null,
  isSubmitting = false,
  errorMessage,
  onSubmit,
  iaHabilitada = false,
  camposIA = null,
  errorIA = null,
  isLeyendoIA = false,
  iaSinModelo = false,
  onLeerImagen,
  onLimpiarIA,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [archivoIA, setArchivoIA] = useState<File | null>(null);
  const [previaIA, setPreviaIA] = useState(false);
  const [camaraActiva, setCamaraActiva] = useState(false);
  /** GTIN leído que todavía no pudimos resolver contra la lista de fármacos. */
  const [gtinPendiente, setGtinPendiente] = useState<string | null>(null);
  const editando = lote !== null;

  function valoresIniciales(): Values {
    if (lote) {
      return {
        codigoLote: lote.codigoLote,
        idFarmaco: lote.idFarmaco,
        cantidad: String(lote.cantidad),
        fechaFabricacion: lote.fechaFabricacion?.slice(0, 10) ?? '',
        fechaVencimiento: lote.fechaVencimiento?.slice(0, 10) ?? '',
      };
    }
    return {
      ...VACIAS,
      idFarmaco: farmacoPrecargado?.id ?? '',
    };
  }

  const [values, setValues] = useState<Values>(valoresIniciales);
  const [inicial, setInicial] = useState<Values>(valoresIniciales);
  const [errores, setErrores] = useState<
    Partial<Record<keyof Values | 'form', string>>
  >({});

  function handleOpenChange(abierto: boolean) {
    if (abierto) {
      const v = valoresIniciales();
      setValues(v);
      setInicial(v);
      setErrores({});
    } else {
      setValues(VACIAS);
      setInicial(VACIAS);
      setErrores({});
    }
    setArchivoIA(null);
    setCamaraActiva(false);
    setGtinPendiente(null);
    onLimpiarIA?.();
    onOpenChange(abierto);
  }

  const set = (campo: keyof Values, valor: string) => {
    if (campo === 'idFarmaco') setGtinPendiente(null);
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined, form: undefined }));
  };

  // Si el GTIN de la foto está en el catálogo, la búsqueda de la página trae
  // ese fármaco y la selección se resuelve acá, sin escribir estado en un
  // effect. Si no coincide, el usuario lo elige a mano.
  const farmacoPorGtin = gtinPendiente
    ? farmacos.find((farmaco) => farmaco.gtin === gtinPendiente)
    : undefined;
  const idFarmaco = farmacoPorGtin?.id ?? values.idFarmaco;

  // La propuesta se aplica solo tras un clic explícito. Los campos ilegibles
  // (null) dejan el valor anterior: nunca se inventa ni se sobreescribe. El
  // GTIN resuelve el fármaco si coincide con el catálogo; si no está, se elige
  // manualmente.
  function aplicarCamposIA() {
    if (!camposIA) return;
    setGtinPendiente(camposIA.gtin);
    if (camposIA.gtin) onBusqueda(camposIA.gtin);
    setValues((prev) => ({
      ...prev,
      // Si la precarga tenía otro fármaco, no lo dejamos como selección
      // silenciosa: el GTIN manda si coincide, y si no, elige el usuario.
      idFarmaco: camposIA.gtin ? '' : prev.idFarmaco,
      codigoLote: camposIA.codigoLote ?? prev.codigoLote,
      cantidad:
        camposIA.cantidad !== null ? String(camposIA.cantidad) : prev.cantidad,
      fechaFabricacion: camposIA.fechaFabricacion ?? prev.fechaFabricacion,
      fechaVencimiento: camposIA.fechaVencimiento ?? prev.fechaVencimiento,
    }));
    setErrores((prev) => {
      const copia = { ...prev };
      for (const campo of [
        'idFarmaco',
        'codigoLote',
        'cantidad',
        'fechaFabricacion',
        'fechaVencimiento',
      ] as const) {
        delete copia[campo];
      }
      delete copia.form;
      return copia;
    });
    setArchivoIA(null);
    setCamaraActiva(false);
    onLimpiarIA?.();
  }

  function descartarCamposIA() {
    setArchivoIA(null);
    setPreviaIA(false);
    setCamaraActiva(false);
    setGtinPendiente(null);
    onLimpiarIA?.();
  }

  // El remito elegido vive en memoria: se muestra desde una URL local que se
  // libera cuando cambia el archivo o se cierra el modal.
  const urlPrevia = useMemo(
    () => (archivoIA ? URL.createObjectURL(archivoIA) : null),
    [archivoIA],
  );

  useEffect(() => {
    if (!urlPrevia) return;
    return () => URL.revokeObjectURL(urlPrevia);
  }, [urlPrevia]);

  useEffect(() => {
    if (!previaIA) return;
    function alPresionar(event: KeyboardEvent) {
      if (event.key === 'Escape') setPreviaIA(false);
    }
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [previaIA]);

  useRegistrarFormularioIA(
    'lote',
    isOpen,
    (valores) => {
      const campos = [
        'codigoLote',
        'cantidad',
        'fechaFabricacion',
        'fechaVencimiento',
      ] as const;
      const cambios: Record<string, string> = {};
      for (const campo of campos) {
        if (valores[campo] !== undefined) cambios[campo] = valores[campo];
      }
      if (Object.keys(cambios).length === 0) return;
      setValues((prev) => ({ ...prev, ...cambios }));
      setErrores((prev) => {
        const copia = { ...prev };
        for (const campo of Object.keys(cambios) as (keyof Values)[]) {
          delete copia[campo];
        }
        delete copia.form;
        return copia;
      });
    },
    {
      clave: JSON.stringify(values),
      estado: () => {
        const faltan: string[] = [];
        if (!values.codigoLote.trim()) faltan.push('codigoLote');
        if (!editando && !farmacoPrecargado && !idFarmaco) {
          faltan.push('idFarmaco');
        }
        if (!values.cantidad.trim()) faltan.push('cantidad');
        if (!values.fechaVencimiento) faltan.push('fechaVencimiento');
        return {
          paso: 'datos',
          valores: {
            codigoLote: values.codigoLote,
            cantidad: values.cantidad,
            fechaFabricacion: values.fechaFabricacion,
            fechaVencimiento: values.fechaVencimiento,
          },
          faltan,
          accionesDisponibles: ['confirmar'],
        };
      },
      ejecutar: (accion) => {
        if (accion !== 'confirmar') return false;
        formRef.current?.requestSubmit();
        return true;
      },
    },
  );

  // No forzar selección por precarga; solo prellenar búsqueda. La selección la hace el usuario.

  function validar(): Values | null {
    const errores_: Partial<Record<keyof Values | 'form', string>> = {};

    const codigoLote = values.codigoLote.trim();
    if (!codigoLote) {
      errores_.codigoLote = 'Ingresá el código de lote.';
    } else if (codigoLote.length > 64) {
      errores_.codigoLote = 'El código de lote no puede superar 64 caracteres.';
    }

    if (!editando && !idFarmaco) {
      errores_.idFarmaco = 'Elegí el fármaco del lote.';
    }
    const cantidad = Number(values.cantidad);
    if (!values.cantidad || !Number.isInteger(cantidad) || cantidad < 0) {
      errores_.cantidad = 'Ingresá un número entero mayor o igual a cero.';
    }

    if (editando) {
      const sinCambios =
        codigoLote === inicial.codigoLote.trim() &&
        values.cantidad === inicial.cantidad &&
        values.fechaFabricacion === inicial.fechaFabricacion &&
        values.fechaVencimiento === inicial.fechaVencimiento;
      if (sinCambios) {
        errores_.form = 'Realizá al menos un cambio para guardar.';
      }
    }

    const hoy = new Date().toLocaleDateString('en-CA', {
      timeZone: 'America/Argentina/Buenos_Aires',
    });
    if (
      values.fechaFabricacion &&
      !/^\d{4}-\d{2}-\d{2}$/.test(values.fechaFabricacion)
    ) {
      errores_.fechaFabricacion = 'Formato de fecha inválido.';
    } else if (values.fechaFabricacion && values.fechaFabricacion > hoy) {
      errores_.fechaFabricacion =
        'La fecha de fabricación no puede ser futura.';
    }

    if (!values.fechaVencimiento) {
      errores_.fechaVencimiento = 'Ingresá la fecha de vencimiento.';
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(values.fechaVencimiento)) {
      errores_.fechaVencimiento = 'Formato de fecha inválido.';
    } else if (
      values.fechaFabricacion &&
      /^\d{4}-\d{2}-\d{2}$/.test(values.fechaFabricacion) &&
      values.fechaVencimiento < values.fechaFabricacion
    ) {
      errores_.fechaVencimiento =
        'La fecha de vencimiento no puede ser anterior a la fecha de fabricación.';
    }

    setErrores(errores_);
    return Object.keys(errores_).length > 0 ? null : values;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const validos = validar();
    if (!validos) return;

    onSubmit({
      hospitalId,
      codigoLote: validos.codigoLote.trim(),
      idFarmaco: editando ? lote.idFarmaco : idFarmaco,
      cantidad: Number(validos.cantidad),
      fechaFabricacion: validos.fechaFabricacion || null,
      fechaVencimiento: validos.fechaVencimiento,
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title={editando ? 'Editar lote' : 'Recibir lote'}
      description={
        editando
          ? 'Actualizá los datos del lote. El fármaco no se puede cambiar y el código debe ser único dentro del hospital.'
          : 'Ingreso de stock al depósito del hospital.'
      }
      confirmLabel={editando ? 'Guardar cambios' : 'Recibir lote'}
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        {errorMessage || errores.form ? (
          <p role="alert" className="text-sm text-red-600">
            {errores.form ?? errorMessage}
          </p>
        ) : null}

        {!editando && iaHabilitada ? (
          <div className="space-y-2 rounded-lg border border-border bg-pale-grey/40 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-pure-white px-3 py-2 text-sm text-primary-dark">
                <ImagePlus className="size-4" aria-hidden="true" />
                <span className="max-w-48 truncate">
                  {archivoIA ? 'Cambiar imagen' : 'Adjuntar imagen del remito'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) =>
                    setArchivoIA(event.target.files?.[0] ?? null)
                  }
                />
              </label>
              {archivoIA ? (
                <button
                  type="button"
                  onClick={() => setPreviaIA(true)}
                  title="Ver vista previa"
                  className="text-primary inline-flex max-w-56 items-center gap-1.5 truncate text-sm font-medium underline-offset-2 hover:underline"
                >
                  <FileImage className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{archivoIA.name}</span>
                </button>
              ) : null}
              {!camaraActiva ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  isDisabled={!onLeerImagen || isLeyendoIA || isSubmitting}
                  onPress={() => setCamaraActiva(true)}
                >
                  <Camera className="size-4" aria-hidden="true" />
                  Usar cámara
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                isDisabled={
                  !archivoIA ||
                  !onLeerImagen ||
                  iaSinModelo ||
                  isLeyendoIA ||
                  isSubmitting ||
                  camaraActiva
                }
                onPress={() => archivoIA && onLeerImagen?.(archivoIA)}
              >
                <Sparkles className="size-4" aria-hidden="true" />
                {isLeyendoIA ? 'Leyendo…' : 'Leer imagen'}
              </Button>
            </div>

            {previaIA && urlPrevia && archivoIA ? (
              <div className="space-y-2 rounded-lg border border-border bg-pure-white p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-primary-dark/60">
                    Vista previa del remito
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={urlPrevia}
                      download={archivoIA.name}
                      className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                      Descargar
                    </a>
                    <button
                      type="button"
                      onClick={() => setPreviaIA(false)}
                      title="Cerrar vista previa"
                      aria-label="Cerrar vista previa"
                      className="rounded p-0.5 text-primary-dark/60 transition hover:bg-pale-grey hover:text-primary-dark"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <img
                  src={urlPrevia}
                  alt={`Remito ${archivoIA.name}`}
                  className="mx-auto max-h-72 rounded-lg border border-border object-contain"
                />
              </div>
            ) : null}

            {camaraActiva ? (
              <CamaraCaptura
                onCapturar={(archivo) => {
                  setArchivoIA(archivo);
                  setCamaraActiva(false);
                }}
                onCancelar={() => setCamaraActiva(false)}
              />
            ) : null}

            <p className="text-xs text-primary-dark/60">
              La lectura es una propuesta: revisá los campos antes de guardar.
              El fármaco se resuelve por GTIN si está en el catálogo; si falta o
              no coincide, elegilo manualmente. Los datos no leídos se cargan a
              mano.
            </p>

            {iaSinModelo ? (
              <p className="text-sm text-amber-700">
                La lectura automática no está disponible. Seguí con la carga
                manual del lote.
              </p>
            ) : null}
            {errorIA ? (
              <p role="alert" className="text-sm text-red-600">
                {errorIA}
              </p>
            ) : null}

            {camposIA ? (
              <div
                aria-live="polite"
                className="space-y-2 rounded-lg border border-primary-dark/20 bg-pure-white p-3"
              >
                <p className="text-xs font-semibold text-primary-dark">
                  Campos leídos (sin confirmar)
                </p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-primary-dark/80">
                  {(
                    [
                      ['GTIN', camposIA.gtin],
                      ['Código de lote', camposIA.codigoLote],
                      ['Cantidad', camposIA.cantidad],
                      ['Fabricación', camposIA.fechaFabricacion],
                      ['Vencimiento', camposIA.fechaVencimiento],
                      ['Fármaco leído', camposIA.nombreFarmaco],
                    ] as const
                  ).map(([etiqueta, valor]) => (
                    <div key={etiqueta} className="contents">
                      <dt className="font-medium">{etiqueta}</dt>
                      <dd className="text-primary-dark/60">
                        {valor === null ? 'No identificado' : valor}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" onPress={aplicarCamposIA}>
                    Usar campos
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onPress={descartarCamposIA}
                  >
                    Descartar
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <FormField
          name="codigoLote"
          label="Código de lote"
          isRequired
          errorMessage={errores.codigoLote}
        >
          <Input
            value={values.codigoLote}
            onChange={(e) => set('codigoLote', e.target.value)}
            placeholder="Ej.: LOTE-2026-001"
            maxLength={64}
            autoComplete="off"
          />
        </FormField>

        {editando ? (
          <p className="rounded-lg border border-border bg-pale-grey/40 px-3 py-2 text-sm text-primary-dark/70">
            <span className="font-medium">Fármaco:</span> {lote.farmacoNombre}
          </p>
        ) : farmacoPrecargado ? (
          <div className="space-y-1">
            <p className="text-xs font-medium text-primary-dark/70">Fármaco</p>
            <p className="rounded-lg border border-border bg-pale-grey/40 px-3 py-2 text-sm text-primary-dark/80">
              {farmacoPrecargado.label}
            </p>
          </div>
        ) : (
          <FarmacoSelect
            farmacos={farmacos}
            value={idFarmaco}
            onChange={(valor) => set('idFarmaco', valor)}
            busqueda={busqueda}
            onBusqueda={onBusqueda}
            pagina={pagina}
            totalPaginas={totalPaginas}
            onPagina={onPagina}
            isLoading={isLoading}
            label="Fármaco"
            placeholder="Seleccioná un fármaco"
            errorMessage={errores.idFarmaco}
          />
        )}

        <FormField
          name="cantidad"
          label={editando ? 'Cantidad' : 'Cantidad recibida'}
          isRequired
          errorMessage={errores.cantidad}
        >
          <Input
            type="number"
            min={0}
            value={values.cantidad}
            onChange={(e) => set('cantidad', e.target.value)}
            placeholder="120"
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField
            name="fechaFabricacion"
            label="Fecha de fabricación (opcional)"
            description="Si no figura en el remito, dejala vacía."
            errorMessage={errores.fechaFabricacion}
          >
            <Input
              type="date"
              value={values.fechaFabricacion}
              onChange={(e) => set('fechaFabricacion', e.target.value)}
            />
          </FormField>
          <FormField
            name="fechaVencimiento"
            label="Fecha de vencimiento"
            isRequired
            errorMessage={errores.fechaVencimiento}
          >
            <Input
              type="date"
              value={values.fechaVencimiento}
              onChange={(e) => set('fechaVencimiento', e.target.value)}
            />
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
