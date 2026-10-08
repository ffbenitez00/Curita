import { Button, Input } from '@heroui/react';
import { Plus, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import type { Condicion } from '@/types/condicion';
import type {
  CrearFarmacoRequest,
  ExcipienteListado,
  FarmacoListado,
  PrincipioActivoListado,
} from '@/types/farmaco';
import { etiquetaFarmaco } from './etiquetaFarmaco';

/** Búsqueda de fármacos alimentada por la página (el componente no fetchea). */
export type BusquedaFarmacos = {
  busqueda: string;
  onBusqueda: (valor: string) => void;
  opciones: FarmacoListado[];
};

/** Fila de composición tal como vive en el formulario (strings de inputs). */
type FilaPa = { id: string; cantidad: string; unidad: string };
type FilaExcipienteForm = FilaPa & { funcion: string };

type Values = {
  nombreComercial: string;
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

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isSubmitting?: boolean;
  /** Errores del server por campo. */
  errores?: Record<string, string>;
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
  principiosActivos,
  excipientes,
  condiciones,
  busquedaCon,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(valoresIniciales);
  const [erroresForm, setErroresForm] = useState<Record<string, string>>({});

  /** Reset al cerrar: la próxima apertura arranca limpia. */
  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      setValues(valoresIniciales());
      setErroresForm({});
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
      title="Alta de fármaco"
      description="Alta en el catálogo global de farmacia."
      confirmLabel="Crear fármaco"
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
            description="Ej.: 20 comprimidos o 60 ml."
            errorMessage={erroresForm.cantidad || errores.cantidad}
          >
            <Input
              type="number"
              min={1}
              value={values.cantidad}
              onChange={(e) => set('cantidad', e.target.value)}
              placeholder="20"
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
              placeholder="comprimidos"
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
              onChange={busquedaCon.onBusqueda}
              placeholder="Buscar fármacos…"
            />
            <div className="flex items-end gap-2">
              <Select
                name="farmaco-con"
                label="Fármaco"
                value=""
                onChange={(id) => {
                  if (id) {
                    setValues((prev) => ({
                      ...prev,
                      contraindicadoCon: [...prev.contraindicadoCon, id],
                    }));
                  }
                }}
                options={busquedaCon.opciones
                  .filter((opcion) => !seleccionadosCon.has(opcion.id))
                  .map((opcion) => ({
                    value: opcion.id,
                    label: etiquetaFarmaco(opcion),
                  }))}
                placeholder="Seleccioná un fármaco"
                isDisabled={isSubmitting}
                className="flex-1"
              />
            </div>
            {values.contraindicadoCon.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {values.contraindicadoCon.map((id) => {
                  const farmaco = busquedaCon.opciones.find((o) => o.id === id);
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 rounded-full bg-primary-dark/5 px-2 py-0.5 text-xs text-primary-dark"
                    >
                      {farmaco ? farmaco.nombreComercial : id.slice(0, 8)}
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
