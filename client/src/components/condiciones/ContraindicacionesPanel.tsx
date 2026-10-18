import { Button, Tabs } from '@heroui/react';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';

import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import type { Condicion, ContraindicadoCon } from '@/types/condicion';
import type { FarmacoListado } from '@/types/farmaco';

export type PestanaContraindicacion = 'condicion' | 'farmaco';

/** Búsqueda de fármacos alimentada por la página (los componentes no fetchan). */
export type BusquedaFarmacos = {
  busqueda: string;
  onBusqueda: (valor: string) => void;
  opciones: FarmacoListado[];
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  pestana: PestanaContraindicacion;
  onPestanaChange: (pestana: PestanaContraindicacion) => void;
  /** Catálogo para el select de fármaco × condición. */
  condiciones: Condicion[];
  /** Condición activa; su `contraindicadoEn` es la lista a gestionar. */
  condicionSeleccionada: Condicion | null;
  onCondicionChange: (idCondicion: string) => void;
  /** Fármaco base de fármaco × fármaco; `''` = sin elegir. */
  idFarmacoBase: string;
  onFarmacoBaseChange: (idFarmaco: string) => void;
  /**
   * Detalle del base (nombre + pares). `null` mientras no se elige; `{nombre:
   * null, ...}` mientras carga.
   */
  base: {
    nombre: string | null;
    relacionados: ContraindicadoCon[];
    isLoading: boolean;
  } | null;
  /** Una búsqueda por cada select de fármacos del panel. */
  busquedas: {
    en: BusquedaFarmacos;
    base: BusquedaFarmacos;
    con: BusquedaFarmacos;
  };
  /** Sin `condiciones.gestionar` el panel queda en solo lectura. */
  puedeGestionar: boolean;
  isSaving?: boolean;
  /** Error del server (p. ej. par duplicado), sin perder el contexto. */
  errorMessage?: string;
  onAgregarEn: (idFarmaco: string) => void;
  onQuitarEn: (idFarmaco: string) => void;
  onAgregarCon: (idRelacionado: string) => void;
  onQuitarCon: (idRelacionado: string) => void;
};

function etiquetaFarmaco(farmaco: FarmacoListado): string {
  return farmaco.presentacion
    ? `${farmaco.nombreComercial} (${farmaco.presentacion})`
    : farmaco.nombreComercial;
}

/** Lista de chips con botón de quitar por item. */
function Chips({
  items,
  puedeQuitar,
  onQuitar,
  ariaQuitar,
}: {
  items: { id: string; nombre: string }[];
  puedeQuitar: boolean;
  onQuitar?: (id: string) => void;
  ariaQuitar: (nombre: string) => string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-primary-dark/50">Sin registros.</p>;
  }
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-pale-grey py-0.5 pr-1 pl-3 text-sm"
        >
          <span>{item.nombre}</span>
          {puedeQuitar && onQuitar ? (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => onQuitar(item.id)}
              aria-label={ariaQuitar(item.nombre)}
              className="min-w-0 rounded-full p-1"
            >
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Búsqueda + select + botón para vincular un fármaco nuevo. */
function AgregarFarmacoRow({
  nombre,
  etiqueta,
  busqueda,
  onBusqueda,
  opciones,
  excluidos,
  isDisabled,
  onAgregar,
}: {
  nombre: string;
  etiqueta: string;
  busqueda: string;
  onBusqueda: (valor: string) => void;
  opciones: FarmacoListado[];
  /** Ya vinculados (o el base mismo): no se ofrecen de nuevo. */
  excluidos: ReadonlySet<string>;
  isDisabled: boolean;
  onAgregar: (idFarmaco: string) => void;
}) {
  const [nuevo, setNuevo] = useState('');
  const disponibles = opciones.filter((opcion) => !excluidos.has(opcion.id));
  const puedeAgregar = nuevo !== '' && !isDisabled;

  return (
    <div className="space-y-2 rounded-lg border border-border bg-pure-white p-3">
      <SearchField
        value={busqueda}
        onChange={onBusqueda}
        placeholder="Buscar fármacos…"
      />
      <div className="flex items-end gap-2">
        <Select
          name={nombre}
          label={etiqueta}
          value={nuevo}
          onChange={setNuevo}
          options={disponibles.map((opcion) => ({
            value: opcion.id,
            label: etiquetaFarmaco(opcion),
          }))}
          placeholder="Seleccioná un fármaco"
          isDisabled={isDisabled}
          className="flex-1"
        />
        <Button
          variant="primary"
          onPress={() => {
            onAgregar(nuevo);
            setNuevo('');
          }}
          isDisabled={!puedeAgregar}
        >
          <Plus className="size-4" aria-hidden="true" />
          Agregar
        </Button>
      </div>
    </div>
  );
}

export function ContraindicacionesPanel({
  isOpen,
  onOpenChange,
  pestana,
  onPestanaChange,
  condiciones,
  condicionSeleccionada,
  onCondicionChange,
  idFarmacoBase,
  onFarmacoBaseChange,
  base,
  busquedas,
  puedeGestionar,
  isSaving = false,
  errorMessage,
  onAgregarEn,
  onQuitarEn,
  onAgregarCon,
  onQuitarCon,
}: Props) {
  const contraindicados = condicionSeleccionada?.contraindicadoEn ?? [];
  const enExcluidos = new Set(contraindicados.map((item) => item.id));
  const conExcluidos = new Set(
    (base?.relacionados ?? []).map((item) => item.idFarmaco),
  );
  if (idFarmacoBase) conExcluidos.add(idFarmacoBase);

  const escribir = puedeGestionar && !isSaving;

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Contraindicaciones"
      description="Fármaco × condición y fármaco × fármaco."
      cancelLabel="Cerrar"
    >
      <Tabs
        aria-label="Contraindicaciones"
        selectedKey={pestana}
        onSelectionChange={(key) =>
          onPestanaChange(key as PestanaContraindicacion)
        }
      >
        <Tabs.List>
          <Tabs.Tab id="condicion">Fármaco × condición</Tabs.Tab>
          <Tabs.Tab id="farmaco">Fármaco × fármaco</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel id="condicion">
          {errorMessage ? (
            <p role="alert" className="mb-3 text-sm text-red-600">
              {errorMessage}
            </p>
          ) : null}
          {condiciones.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              No hay condiciones cargadas.
            </p>
          ) : (
            <div className="space-y-6">
              <Select
                name="condicion"
                label="Condición"
                value={condicionSeleccionada?.id ?? ''}
                onChange={onCondicionChange}
                options={condiciones.map((condicion) => ({
                  value: condicion.id,
                  label: condicion.nombre,
                }))}
                isDisabled={!puedeGestionar}
              />

              <section>
                <h3 className="mb-2 text-sm font-medium">
                  Fármacos contraindicados
                </h3>
                <Chips
                  items={contraindicados.map((item) => ({
                    id: item.id,
                    nombre: item.nombreComercial,
                  }))}
                  puedeQuitar={escribir}
                  onQuitar={onQuitarEn}
                  ariaQuitar={(nombre) => `Quitar ${nombre} de la condición`}
                />
              </section>

              {puedeGestionar ? (
                <AgregarFarmacoRow
                  nombre="farmacoNuevoEn"
                  etiqueta="Fármaco a agregar"
                  busqueda={busquedas.en.busqueda}
                  onBusqueda={busquedas.en.onBusqueda}
                  opciones={busquedas.en.opciones}
                  excluidos={enExcluidos}
                  isDisabled={isSaving}
                  onAgregar={onAgregarEn}
                />
              ) : null}
            </div>
          )}
        </Tabs.Panel>

        <Tabs.Panel id="farmaco">
          {errorMessage ? (
            <p role="alert" className="mb-3 text-sm text-red-600">
              {errorMessage}
            </p>
          ) : null}
          <div className="space-y-6">
            <section>
              <h3 className="mb-2 text-sm font-medium">Fármaco base</h3>
              <div className="flex items-end gap-2">
                <SearchField
                  value={busquedas.base.busqueda}
                  onChange={busquedas.base.onBusqueda}
                  placeholder="Buscar fármacos…"
                  className="flex-1"
                />
                <Select
                  name="farmacoBase"
                  label="Fármaco base"
                  value={idFarmacoBase}
                  onChange={onFarmacoBaseChange}
                  options={busquedas.base.opciones.map((opcion) => ({
                    value: opcion.id,
                    label: etiquetaFarmaco(opcion),
                  }))}
                  placeholder="Seleccioná un fármaco"
                  isDisabled={!puedeGestionar}
                  className="w-1/2"
                />
              </div>
            </section>

            {idFarmacoBase === '' ? (
              <p className="text-sm text-primary-dark/60">
                Buscá y elegí el fármaco base para ver sus pares.
              </p>
            ) : base?.isLoading ? (
              <p className="text-sm text-primary-dark/60">Cargando…</p>
            ) : (
              <>
                <section>
                  <h3 className="mb-2 text-sm font-medium">
                    Fármacos relacionados
                  </h3>
                  <Chips
                    items={(base?.relacionados ?? []).map((item) => ({
                      id: item.idFarmaco,
                      nombre: item.nombreComercial,
                    }))}
                    puedeQuitar={escribir}
                    onQuitar={onQuitarCon}
                    ariaQuitar={(nombre) =>
                      `Quitar ${nombre} de los relacionados`
                    }
                  />
                </section>

                {puedeGestionar ? (
                  <AgregarFarmacoRow
                    nombre="farmacoNuevoCon"
                    etiqueta="Fármaco relacionado"
                    busqueda={busquedas.con.busqueda}
                    onBusqueda={busquedas.con.onBusqueda}
                    opciones={busquedas.con.opciones}
                    excluidos={conExcluidos}
                    isDisabled={isSaving}
                    onAgregar={onAgregarCon}
                  />
                ) : null}
              </>
            )}
          </div>
        </Tabs.Panel>
      </Tabs>
    </Modal>
  );
}
