import { Button, Input } from '@heroui/react';
import { Plus, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';

import { useRegistrarFormularioIA } from '@/context/ia-formularios';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import type { Condicion } from '@/types/condicion';
import type {
  CrearFarmacoRequest,
  ExcipienteListado,
  FarmacoDetalle,
  FarmacoListado,
  PrincipioActivoListado,
} from '@/types/farmaco';
import { etiquetaFarmaco } from './etiquetaFarmaco';

/** Búsqueda de fármacos alimentada por la página (el componente no fetchea). */
export type BusquedaFarmacos = {
  busqueda: string;
  onBusqueda: (valor: string) => void;
  opciones: FarmacoListado[];
  pagina: number;
  totalPaginas: number;
  onPagina: (pagina: number) => void;
  isLoading?: boolean;
};

/** Fila de composición tal como vive en el formulario (strings de inputs). */
type FilaPa = { id: string; cantidad: string; unidad: string };
type FilaExcipienteForm = FilaPa & { funcion: string };

type Values = {
  nombreComercial: string;
  gtin: string;
  presentacion: string;
  descripcion: string;
  laboratorio: string;
  cantidad: string;
  unidad: string;
  pa: FilaPa[];
  excipientes: FilaExcipienteForm[];
  contraindicadoEn: string[];
  contraindicadoCon: string[];
};

const LIMITES = {
  nombreComercial: 500,
  presentacion: 100,
  descripcion: 2000,
  laboratorio: 255,
  unidad: 20,
  funcion: 100,
};

const NUEVA_FILA_PA: FilaPa = { id: '', cantidad: '', unidad: '' };
const NUEVA_FILA_EXCIPIENTE: FilaExcipienteForm = {
  id: '',
  cantidad: '',
  unidad: '',
  funcion: '',
};

function numeroOCantidad(entrada: string): number | null {
  const texto = entrada.trim();
  if (!texto) return null;
  const valor = Number(texto);
  if (!Number.isInteger(valor) || valor < 1) return null;
  return valor;
}

function valoresIniciales(): Values {
  return {
    nombreComercial: '',
    gtin: '',
    presentacion: '',
    descripcion: '',
    laboratorio: '',
    cantidad: '',
    unidad: '',
    pa: [],
    excipientes: [],
    contraindicadoEn: [],
    contraindicadoCon: [],
  };
}

/** Carga la ficha existente en el formulario (modo edicion). */
function valoresDesdeDetalle(detalle: FarmacoDetalle): Values {
  return {
    nombreComercial: detalle.nombreComercial,
    gtin: detalle.gtin,
    presentacion: detalle.presentacion ?? '',
    descripcion: detalle.descripcion ?? '',
    laboratorio: detalle.laboratorio ?? '',
    cantidad: detalle.cantidad !== null ? String(detalle.cantidad) : '',
    unidad: detalle.unidad ?? '',
    pa: detalle.principiosActivos.map((pa) => ({
      id: pa.id,
      cantidad: pa.cantidad !== null ? String(pa.cantidad) : '',
      unidad: pa.unidad ?? '',
    })),
    excipientes: detalle.excipientes.map((ex) => ({
      id: ex.id,
      cantidad: ex.cantidad !== null ? String(ex.cantidad) : '',
      unidad: ex.unidad ?? '',
      funcion: ex.funcion ?? '',
    })),
    contraindicadoEn: detalle.contraindicadoEn.map((c) => c.idCondicion),
    contraindicadoCon: detalle.contraindicadoCon.map((c) => c.idFarmaco),
  };
}

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isSubmitting?: boolean;
  /** Errores del server por campo. */
  errores?: Record<string, string>;
  /** Ficha a editar; sin esto el formulario es de alta. */
  farmaco?: FarmacoDetalle | null;
  /** Alta inline de composición desde el propio modal. */
  onCrearPrincipioActivo?: (nombre: string) => Promise<{ id: string }>;
  onCrearExcipiente?: (nombre: string) => Promise<{ id: string }>;
  principiosActivos: PrincipioActivoListado[];
  excipientes: ExcipienteListado[];
  condiciones: Condicion[];
  /** Búsqueda de fármacos para el picker "No administrar con". */
  busquedaCon: BusquedaFarmacos;
  onSubmit: (payload: CrearFarmacoRequest) => void;
};

export function FarmacoFormModal({
  isOpen,
  onOpenChange,
  isSubmitting = false,
  errores = {},
  farmaco = null,
  onCrearPrincipioActivo,
  onCrearExcipiente,
  principiosActivos,
  excipientes,
  condiciones,
  busquedaCon,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const esEdicion = farmaco !== null;
  const [values, setValues] = useState<Values>(() =>
    farmaco ? valoresDesdeDetalle(farmaco) : valoresIniciales(),
  );
  const [erroresForm, setErroresForm] = useState<Record<string, string>>({});
  const [nuevoPa, setNuevoPa] = useState('');
  const [nuevoExcipiente, setNuevoExcipiente] = useState('');
  const [creandoPa, setCreandoPa] = useState(false);
  const [creandoExcipiente, setCreandoExcipiente] = useState(false);
  const [errorInlinePa, setErrorInlinePa] = useState<string | null>(null);
  const [errorInlineExcipiente, setErrorInlineExcipiente] = useState<
    string | null
  >(null);

  /** Reset al cerrar: la próxima apertura arranca limpia. */
  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      setValues(farmaco ? valoresDesdeDetalle(farmaco) : valoresIniciales());
      setErroresForm({});
      setNuevoPa('');
      setNuevoExcipiente('');
      setErrorInlinePa(null);
      setErrorInlineExcipiente(null);
    }
    onOpenChange(abierto);
  }

  const set = (campo: keyof Values, valor: string | string[]) => {
    setValues((prev) => ({ ...prev, [campo]: valor }) as Values);
    setErroresForm((prev) => {
      if (!(campo in prev)) return prev;
      const copia = { ...prev };
      delete copia[campo];
      return copia;
    });
  };

  useRegistrarFormularioIA(
    'farmaco',
    isOpen,
    (valores) => {
      const campos = [
        'nombreComercial',
        'gtin',
        'presentacion',
        'descripcion',
        'laboratorio',
        'cantidad',
        'unidad',
      ] as const;
      const cambios: Record<string, string> = {};
      for (const campo of campos) {
        if (valores[campo] !== undefined) cambios[campo] = valores[campo];
      }
      if (Object.keys(cambios).length === 0) return;
      setValues((prev) => ({ ...prev, ...cambios }) as Values);
      setErroresForm((prev) => {
        const copia = { ...prev };
        for (const campo of Object.keys(cambios)) delete copia[campo];
        return copia;
      });
    },
    {
      clave: JSON.stringify(values),
      estado: () => ({
        paso: 'datos',
        valores: {
          nombreComercial: values.nombreComercial,
          gtin: values.gtin,
          presentacion: values.presentacion,
          descripcion: values.descripcion,
          laboratorio: values.laboratorio,
          cantidad: values.cantidad,
          unidad: values.unidad,
        },
        faltan: [
          ...(values.nombreComercial.trim() ? [] : ['nombreComercial']),
          ...(/^\d{14}$/.test(values.gtin.trim()) ? [] : ['gtin']),
        ],
        accionesDisponibles: ['confirmar'],
      }),
      ejecutar: (accion) => {
        if (accion !== 'confirmar') return false;
        formRef.current?.requestSubmit();
        return true;
      },
    },
  );

  const setFila =
    (campo: 'pa' | 'excipientes', indice: number) =>
    (cambios: Partial<FilaPa>) => {
      setValues((prev) => ({
        ...prev,
        [campo]: (prev[campo] as FilaPa[]).map((fila, i) =>
          i === indice ? { ...fila, ...cambios } : fila,
        ),
      }));
    };

  const quitarFila = (campo: 'pa' | 'excipientes', indice: number) => {
    setValues((prev) => ({
      ...prev,
      [campo]: (prev[campo] as FilaPa[]).filter((_fila, i) => i !== indice),
    }));
  };

  const reemplazarCondicion = (indice: number, nuevoId: string) => {
    setValues((prev) => ({
      ...prev,
      contraindicadoEn: prev.contraindicadoEn.map((id, i) =>
        i === indice ? nuevoId : id,
      ),
    }));
  };

  const quitarCondicion = (indice: number) => {
    setValues((prev) => ({
      ...prev,
      contraindicadoEn: prev.contraindicadoEn.filter((_id, i) => i !== indice),
    }));
  };

  const agregarCondicion = () => {
    setValues((prev) => {
      const disponibles = condiciones.filter(
        (condicion) => !prev.contraindicadoEn.includes(condicion.id),
      );
      if (disponibles.length === 0) return prev;
      return {
        ...prev,
        contraindicadoEn: [...prev.contraindicadoEn, disponibles[0].id],
      };
    });
  };

  const seleccionadosPA = new Set(values.pa.map((fila) => fila.id));
  const seleccionadosExcipientes = new Set(
    values.excipientes.map((fila) => fila.id),
  );
  const seleccionadosCon = new Set(values.contraindicadoCon);

  function validar(): Values | null {
    const errores_: Record<string, string> = {};

    if (!values.nombreComercial.trim()) {
      errores_.nombreComercial = 'Ingresá el nombre comercial.';
    } else if (values.nombreComercial.trim().length > LIMITES.nombreComercial) {
      errores_.nombreComercial = `Máximo ${LIMITES.nombreComercial} caracteres.`;
    }
    if (!/^\d{14}$/.test(values.gtin.trim())) {
      errores_.gtin = 'Ingresá un GTIN de 14 dígitos.';
    }
    if (values.presentacion.length > LIMITES.presentacion) {
      errores_.presentacion = `Máximo ${LIMITES.presentacion} caracteres.`;
    }
    if (values.descripcion.length > LIMITES.descripcion) {
      errores_.descripcion = `Máximo ${LIMITES.descripcion} caracteres.`;
    }
    if (values.laboratorio.length > LIMITES.laboratorio) {
      errores_.laboratorio = `Máximo ${LIMITES.laboratorio} caracteres.`;
    }
    if (values.unidad.length > LIMITES.unidad) {
      errores_.unidad = `Máximo ${LIMITES.unidad} caracteres.`;
    }
    if (values.cantidad && numeroOCantidad(values.cantidad) === null) {
      errores_.cantidad = 'Ingresá un número entero mayor a cero.';
    }
    for (const fila of values.pa) {
      if (fila.cantidad && numeroOCantidad(fila.cantidad) === null) {
        errores_.pa = 'Las cantidades deben ser enteros mayores a cero.';
        break;
      }
    }
    for (const fila of values.excipientes) {
      if (fila.cantidad && numeroOCantidad(fila.cantidad) === null) {
        errores_.excipientes =
          'Las cantidades deben ser enteros mayores a cero.';
        break;
      }
      if (fila.funcion.length > LIMITES.funcion) {
        errores_.funcion = `Máximo ${LIMITES.funcion} caracteres.`;
        break;
      }
    }

    setErroresForm(errores_);
    return Object.keys(errores_).length > 0 ? null : values;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const validos = validar();
    if (!validos) return;

    onSubmit({
      nombreComercial: validos.nombreComercial.trim(),
      gtin: validos.gtin.trim(),
      descripcion: validos.descripcion.trim() || null,
      presentacion: validos.presentacion.trim() || null,
      laboratorio: validos.laboratorio.trim() || null,
      cantidad: numeroOCantidad(validos.cantidad),
      unidad: validos.unidad.trim() || null,
      principiosActivos: validos.pa
        .filter((fila) => fila.id !== '')
        .map((fila) => ({
          idPrincipioActivo: fila.id,
          cantidad: numeroOCantidad(fila.cantidad),
          unidad: fila.unidad.trim() || null,
        })),
      excipientes: validos.excipientes
        .filter((fila) => fila.id !== '')
        .map((fila) => ({
          idExcipiente: fila.id,
          cantidad: numeroOCantidad(fila.cantidad),
          unidad: fila.unidad.trim() || null,
          funcion: fila.funcion.trim() || null,
        })),
      contraindicadoEn: validos.contraindicadoEn,
      contraindicadoCon: validos.contraindicadoCon,
    });
  }

  async function crearPaInline() {
    const nombre = nuevoPa.trim();
    if (!nombre || !onCrearPrincipioActivo) return;
    setErrorInlinePa(null);
    setCreandoPa(true);
    try {
      const { id } = await onCrearPrincipioActivo(nombre);
      setValues((prev) => ({
        ...prev,
        pa: [...prev.pa, { id, cantidad: '', unidad: '' }],
      }));
      setNuevoPa('');
    } catch {
      setErrorInlinePa('No se pudo crear el principio activo.');
    } finally {
      setCreandoPa(false);
    }
  }

  async function crearExcipienteInline() {
    const nombre = nuevoExcipiente.trim();
    if (!nombre || !onCrearExcipiente) return;
    setErrorInlineExcipiente(null);
    setCreandoExcipiente(true);
    try {
      const { id } = await onCrearExcipiente(nombre);
      setValues((prev) => ({
        ...prev,
        excipientes: [
          ...prev.excipientes,
          { id, cantidad: '', unidad: '', funcion: '' },
        ],
      }));
      setNuevoExcipiente('');
    } catch {
      setErrorInlineExcipiente('No se pudo crear el excipiente.');
    } finally {
      setCreandoExcipiente(false);
    }
  }

  const puedeAgregarPA =
    !values.pa.some((fila) => fila.id === '') &&
    principiosActivos.some((pa) => !seleccionadosPA.has(pa.id));
  const puedeAgregarExcipiente =
    !values.excipientes.some((fila) => fila.id === '') &&
    excipientes.some(
      (excipiente) => !seleccionadosExcipientes.has(excipiente.id),
    );
  const noQuedanCondiciones = condiciones.every((condicion) =>
    values.contraindicadoEn.includes(condicion.id),
  );

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title={esEdicion ? 'Editar fármaco' : 'Alta de fármaco'}
      description={
        esEdicion
          ? 'Actualizá el catálogo global de farmacia.'
          : 'Alta en el catálogo global de farmacia.'
      }
      confirmLabel={esEdicion ? 'Guardar cambios' : 'Crear fármaco'}
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="space-y-5"
        noValidate
      >
        <FormField
          name="nombreComercial"
          label="Nombre comercial"
          isRequired
          errorMessage={erroresForm.nombreComercial || errores.nombreComercial}
        >
          <Input
            value={values.nombreComercial}
            onChange={(e) => set('nombreComercial', e.target.value)}
            placeholder="Ibuprofeno 600"
            maxLength={LIMITES.nombreComercial}
          />
        </FormField>

        <FormField
          name="gtin"
          label="GTIN"
          isRequired
          description="14 dígitos, único por fármaco. Se usa para identificar el envase desde una foto."
          errorMessage={erroresForm.gtin || errores.gtin}
        >
          <Input
            value={values.gtin}
            onChange={(e) => set('gtin', e.target.value)}
            placeholder="77900000000001"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={14}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField
            name="laboratorio"
            label="Laboratorio"
            errorMessage={erroresForm.laboratorio || errores.laboratorio}
          >
            <Input
              value={values.laboratorio}
              onChange={(e) => set('laboratorio', e.target.value)}
              maxLength={LIMITES.laboratorio}
            />
          </FormField>
          <FormField
            name="presentacion"
            label="Presentación"
            errorMessage={erroresForm.presentacion || errores.presentacion}
          >
            <Input
              value={values.presentacion}
              onChange={(e) => set('presentacion', e.target.value)}
              placeholder="Comprimidos"
              maxLength={LIMITES.presentacion}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField
            name="cantidad"
            label="Contenido del envase"
            description="Total de medicamento del envase, no la dosis por unidad. Ej.: 10000 mg (20 comprimidos de 500 mg)."
            errorMessage={erroresForm.cantidad || errores.cantidad}
          >
            <Input
              type="number"
              min={1}
              value={values.cantidad}
              onChange={(e) => set('cantidad', e.target.value)}
              placeholder="10000"
            />
          </FormField>
          <FormField
            name="unidad"
            label="Unidad"
            errorMessage={erroresForm.unidad}
          >
            <Input
              value={values.unidad}
              onChange={(e) => set('unidad', e.target.value)}
              placeholder="mg"
              maxLength={LIMITES.unidad}
            />
          </FormField>
        </div>

        <FormField
          name="descripcion"
          label="Descripción"
          errorMessage={erroresForm.descripcion}
        >
          <Input
            value={values.descripcion}
            onChange={(e) => set('descripcion', e.target.value)}
            maxLength={LIMITES.descripcion}
          />
        </FormField>

        <section className="space-y-2 border-t border-border pt-4">
          <h4 className="text-sm font-medium">Principios activos</h4>
          {erroresForm.pa ? (
            <p role="alert" className="text-sm text-red-600">
              {erroresForm.pa}
            </p>
          ) : null}
          {values.pa.map((fila, indice) => (
            <div
              key={indice}
              className="space-y-2 rounded-lg border border-border bg-pure-white p-3"
            >
              <FilaComposicion
                indice={indice}
                campo="pa"
                etiqueta="Principio activo"
                opciones={principiosActivos.map((pa) => ({
                  value: pa.id,
                  label: pa.nombre,
                  disabled: seleccionadosPA.has(pa.id) && pa.id !== fila.id,
                }))}
                fila={fila}
                error={erroresForm.pa}
                onChange={setFila('pa', indice)}
                onQuitar={() => quitarFila('pa', indice)}
              />
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            isDisabled={!puedeAgregarPA || isSubmitting}
            onPress={() =>
              setValues((prev) => ({
                ...prev,
                pa: [...prev.pa, NUEVA_FILA_PA],
              }))
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            Agregar principio activo
          </Button>
          {onCrearPrincipioActivo ? (
            <div className="flex flex-wrap items-end gap-2 pt-1">
              <FormField
                name="nuevo-pa"
                label="¿No está en el catálogo? Creá un principio activo"
                errorMessage={errorInlinePa ?? undefined}
                className="min-w-56 flex-1"
              >
                <Input
                  value={nuevoPa}
                  onChange={(e) => {
                    setNuevoPa(e.target.value);
                    setErrorInlinePa(null);
                  }}
                  placeholder="Ej.: Amoxicilina"
                  maxLength={100}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void crearPaInline();
                    }
                  }}
                />
              </FormField>
              <Button
                variant="ghost"
                size="sm"
                isDisabled={!nuevoPa.trim() || creandoPa || isSubmitting}
                onPress={() => void crearPaInline()}
              >
                <Plus className="size-4" aria-hidden="true" />
                Crear
              </Button>
            </div>
          ) : null}
        </section>

        <section className="space-y-2 border-t border-border pt-4">
          <h4 className="text-sm font-medium">Excipientes</h4>
          {erroresForm.excipientes ? (
            <p role="alert" className="text-sm text-red-600">
              {erroresForm.excipientes}
            </p>
          ) : null}
          {values.excipientes.map((fila, indice) => (
            <div
              key={indice}
              className="space-y-2 rounded-lg border border-border bg-pure-white p-3"
            >
              <FilaExcipienteForm
                indice={indice}
                opciones={excipientes.map((excipiente) => ({
                  value: excipiente.id,
                  label: excipiente.nombre,
                  disabled:
                    seleccionadosExcipientes.has(excipiente.id) &&
                    excipiente.id !== fila.id,
                }))}
                fila={fila}
                error={erroresForm.excipientes}
                errorFuncion={erroresForm.funcion}
                onChange={setFila('excipientes', indice)}
                onQuitar={() => quitarFila('excipientes', indice)}
              />
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            isDisabled={!puedeAgregarExcipiente || isSubmitting}
            onPress={() =>
              setValues((prev) => ({
                ...prev,
                excipientes: [...prev.excipientes, NUEVA_FILA_EXCIPIENTE],
              }))
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            Agregar excipiente
          </Button>
          {onCrearExcipiente ? (
            <div className="flex flex-wrap items-end gap-2 pt-1">
              <FormField
                name="nuevo-excipiente"
                label="¿No está en el catálogo? Creá un excipiente"
                errorMessage={errorInlineExcipiente ?? undefined}
                className="min-w-56 flex-1"
              >
                <Input
                  value={nuevoExcipiente}
                  onChange={(e) => {
                    setNuevoExcipiente(e.target.value);
                    setErrorInlineExcipiente(null);
                  }}
                  placeholder="Ej.: Almidón de maíz"
                  maxLength={100}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void crearExcipienteInline();
                    }
                  }}
                />
              </FormField>
              <Button
                variant="ghost"
                size="sm"
                isDisabled={
                  !nuevoExcipiente.trim() || creandoExcipiente || isSubmitting
                }
                onPress={() => void crearExcipienteInline()}
              >
                <Plus className="size-4" aria-hidden="true" />
                Crear
              </Button>
            </div>
          ) : null}
        </section>

        <section className="space-y-2 border-t border-border pt-4">
          <h4 className="text-sm font-medium">Contraindicado en condiciones</h4>
          {values.contraindicadoEn.map((id, indice) => (
            <div key={id} className="flex items-end gap-2">
              <Select
                name={`condicion-${indice}`}
                label="Condición"
                value={id}
                onChange={(nuevoId) => reemplazarCondicion(indice, nuevoId)}
                options={condiciones.map((condicion) => ({
                  value: condicion.id,
                  label: condicion.nombre,
                  disabled:
                    values.contraindicadoEn.includes(condicion.id) &&
                    condicion.id !== id,
                }))}
                className="flex-1"
              />
              <Button
                variant="ghost"
                size="sm"
                isIconOnly
                aria-label="Quitar condición"
                onPress={() => quitarCondicion(indice)}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            isDisabled={noQuedanCondiciones || isSubmitting}
            onPress={agregarCondicion}
          >
            <Plus className="size-4" aria-hidden="true" />
            Agregar condición contraindicada
          </Button>
        </section>

        <section className="space-y-2 border-t border-border pt-4">
          <h4 className="text-sm font-medium">No administrar con</h4>
          <div className="space-y-2 rounded-lg border border-border bg-pure-white p-3">
            <SearchField
              value={busquedaCon.busqueda}
              onChange={(v) => {
                busquedaCon.onBusqueda(v);
                busquedaCon.onPagina(1);
              }}
              placeholder="Buscar fármacos…"
            />
            <div className="max-h-40 divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {busquedaCon.isLoading ? (
                <p className="px-3 py-2 text-sm text-primary-dark/60">
                  Cargando…
                </p>
              ) : busquedaCon.opciones.filter(
                  (o) => !seleccionadosCon.has(o.id),
                ).length === 0 ? (
                <p className="px-3 py-2 text-sm text-primary-dark/60">
                  No hay fármacos disponibles.
                </p>
              ) : (
                busquedaCon.opciones
                  .filter((opcion) => !seleccionadosCon.has(opcion.id))
                  .map((opcion) => (
                    <button
                      key={opcion.id}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        setValues((prev) => ({
                          ...prev,
                          contraindicadoCon: [
                            ...prev.contraindicadoCon,
                            opcion.id,
                          ],
                        }))
                      }
                      className="hover:bg-primary/5 w-full px-3 py-2 text-left text-sm"
                    >
                      {etiquetaFarmaco(opcion)}
                    </button>
                  ))
              )}
            </div>
            {busquedaCon.totalPaginas > 1 ? (
              <div className="flex items-center justify-between text-xs text-primary-dark/60">
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={busquedaCon.pagina <= 1}
                  onPress={() => busquedaCon.onPagina(busquedaCon.pagina - 1)}
                >
                  Anterior
                </Button>
                <span>
                  Página {busquedaCon.pagina} de {busquedaCon.totalPaginas}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={busquedaCon.pagina >= busquedaCon.totalPaginas}
                  onPress={() => busquedaCon.onPagina(busquedaCon.pagina + 1)}
                >
                  Siguiente
                </Button>
              </div>
            ) : null}
            {values.contraindicadoCon.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {values.contraindicadoCon.map((id) => {
                  const opcion = busquedaCon.opciones.find((o) => o.id === id);
                  const nombre =
                    opcion?.nombreComercial ??
                    farmaco?.contraindicadoCon.find((c) => c.idFarmaco === id)
                      ?.nombreComercial ??
                    id.slice(0, 8);
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 rounded-full bg-primary-dark/5 px-2 py-0.5 text-xs text-primary-dark"
                    >
                      {nombre}
                      <button
                        type="button"
                        aria-label="Quitar fármaco"
                        className="hover:text-primary text-primary-dark/60"
                        onClick={() =>
                          setValues((prev) => ({
                            ...prev,
                            contraindicadoCon: prev.contraindicadoCon.filter(
                              (actual) => actual !== id,
                            ),
                          }))
                        }
                      >
                        <X className="size-3" aria-hidden="true" />
                      </button>
                    </span>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>
      </form>
    </Modal>
  );
}

type FilaComposicionProps = {
  indice: number;
  campo: 'pa' | 'excipientes';
  etiqueta: string;
  opciones: { value: string; label: string; disabled?: boolean }[];
  fila: FilaPa;
  error?: string;
  onChange: (cambios: Partial<FilaPa>) => void;
  onQuitar: () => void;
};

function FilaComposicion({
  indice,
  campo,
  etiqueta,
  opciones,
  fila,
  error,
  onChange,
  onQuitar,
}: FilaComposicionProps) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Select
        name={`${campo}-${indice}`}
        label={etiqueta}
        value={fila.id}
        onChange={(id) => onChange({ id })}
        options={opciones}
        placeholder="Elegí del catálogo"
        className="min-w-48 flex-1"
      />
      <FormField
        name={`${campo}-cantidad-${indice}`}
        label="Cantidad"
        errorMessage={error}
        className="w-28"
      >
        <Input
          type="number"
          min={1}
          value={fila.cantidad}
          onChange={(e) => onChange({ cantidad: e.target.value })}
          placeholder="—"
        />
      </FormField>
      <FormField
        name={`${campo}-unidad-${indice}`}
        label="Unidad"
        className="w-28"
      >
        <Input
          value={fila.unidad}
          onChange={(e) => onChange({ unidad: e.target.value })}
          placeholder="mg"
          maxLength={LIMITES.unidad}
        />
      </FormField>
      <Button
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label="Quitar fila"
        onPress={onQuitar}
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

type FilaExcipienteProps = {
  indice: number;
  opciones: { value: string; label: string; disabled?: boolean }[];
  fila: FilaExcipienteForm;
  error?: string;
  errorFuncion?: string;
  onChange: (cambios: Partial<FilaExcipienteForm>) => void;
  onQuitar: () => void;
};

function FilaExcipienteForm({
  indice,
  opciones,
  fila,
  error,
  errorFuncion,
  onChange,
  onQuitar,
}: FilaExcipienteProps) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Select
        name={`excipiente-${indice}`}
        label="Excipiente"
        value={fila.id}
        onChange={(id) => onChange({ id })}
        options={opciones}
        placeholder="Elegí del catálogo"
        className="min-w-44 flex-1"
      />
      <FormField
        name={`excipiente-cantidad-${indice}`}
        label="Cantidad"
        errorMessage={error}
        className="w-28"
      >
        <Input
          type="number"
          min={1}
          value={fila.cantidad}
          onChange={(e) => onChange({ cantidad: e.target.value })}
          placeholder="—"
        />
      </FormField>
      <FormField
        name={`excipiente-unidad-${indice}`}
        label="Unidad"
        className="w-28"
      >
        <Input
          value={fila.unidad}
          onChange={(e) => onChange({ unidad: e.target.value })}
          placeholder="mg"
          maxLength={LIMITES.unidad}
        />
      </FormField>
      <FormField
        name={`excipiente-funcion-${indice}`}
        label="Función"
        errorMessage={errorFuncion}
        className="min-w-32 flex-1"
      >
        <Input
          value={fila.funcion}
          onChange={(e) => onChange({ funcion: e.target.value })}
          placeholder="vehículo"
          maxLength={LIMITES.funcion}
        />
      </FormField>
      <Button
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label="Quitar fila"
        onPress={onQuitar}
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
