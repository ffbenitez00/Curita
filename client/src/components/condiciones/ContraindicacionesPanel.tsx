import { Button, Tabs } from '@heroui/react';
import { ArrowLeftRight, Check, Link2, Plus, X } from 'lucide-react';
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
  pagina: number;
  totalPaginas: number;
  onPagina: (pagina: number) => void;
  isLoading?: boolean;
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

const CLASES_TABS =
  'mb-5 grid w-full grid-cols-2 gap-1 rounded-xl border border-border bg-pale-grey/70 p-1 *:rounded-lg *:px-3 *:py-2.5 *:text-sm *:font-medium *:text-primary-dark/65 *:transition-colors *:hover:text-primary-dark *:data-[selected=true]:bg-pure-white *:data-[selected=true]:text-primary-dark *:data-[selected=true]:shadow-sm';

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
    return (
      <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-primary-dark/50">
        Sin registros.
      </p>
    );
  }
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-pure-white py-0.5 pr-1 pl-3 text-sm"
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

/** Búsqueda + listado paginado + selección explícita antes de asociar. */
function AsociarFarmacoCard({
  titulo,
  descripcion,
  textoBoton,
  busqueda,
  onBusqueda,
  opciones,
  pagina,
  totalPaginas,
  onPagina,
  isLoading = false,
  excluidos,
  isDisabled,
  onAgregar,
}: {
  titulo: string;
  descripcion: string;
  textoBoton: string;
  busqueda: string;
  onBusqueda: (valor: string) => void;
  opciones: FarmacoListado[];
  pagina: number;
  totalPaginas: number;
  onPagina: (pagina: number) => void;
  isLoading?: boolean;
  /** Ya vinculados (o el base mismo): no se ofrecen de nuevo. */
  excluidos: ReadonlySet<string>;
  isDisabled: boolean;
  onAgregar: (idFarmaco: string) => void;
}) {
  const [elegido, setElegido] = useState('');
  const disponibles = opciones.filter((opcion) => !excluidos.has(opcion.id));
  const seleccionado = disponibles.find((opcion) => opcion.id === elegido);
  const puedeAgregar = elegido !== '' && !isDisabled;

  function buscar(valor: string) {
    setElegido('');
    onBusqueda(valor);
    onPagina(1);
  }

  return (
    <section className="rounded-xl border border-primary-dark/15 bg-pale-grey/35 p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-darkest-primary">{titulo}</h3>
        <p className="text-xs text-primary-dark/60">{descripcion}</p>
      </div>

      <SearchField
        value={busqueda}
        onChange={buscar}
        placeholder="Buscar por nombre, GTIN o laboratorio…"
      />

      <div className="mt-2 max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-pure-white">
        {isLoading ? (
          <p className="px-3 py-2 text-sm text-primary-dark/60">Cargando…</p>
        ) : disponibles.length === 0 ? (
          <p className="px-3 py-2 text-sm text-primary-dark/60">
            No hay fármacos disponibles con esa búsqueda.
          </p>
        ) : (
          disponibles.map((opcion) => {
            const activo = elegido === opcion.id;
            return (
              <button
                key={opcion.id}
                type="button"
                disabled={isDisabled}
                onClick={() => setElegido(activo ? '' : opcion.id)}
                aria-pressed={activo}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                  activo
                    ? 'bg-primary/10 font-medium text-darkest-primary'
                    : 'hover:bg-primary/5'
                }`}
              >
                <span
                  className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                    activo
                      ? 'border-primary-dark bg-primary-dark text-pure-white'
                      : 'border-border bg-pure-white'
                  }`}
                  aria-hidden="true"
                >
                  {activo ? <Check className="size-3" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  {etiquetaFarmaco(opcion)}
                </span>
              </button>
            );
          })
        )}
      </div>

      {totalPaginas > 1 ? (
        <div className="mt-2 flex items-center justify-between text-xs text-primary-dark/60">
          <Button
            size="sm"
            variant="ghost"
            isDisabled={pagina <= 1}
            onPress={() => onPagina(pagina - 1)}
          >
            Anterior
          </Button>
          <span>
            Página {pagina} de {totalPaginas}
          </span>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={pagina >= totalPaginas}
            onPress={() => onPagina(pagina + 1)}
          >
            Siguiente
          </Button>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <p className="min-w-0 flex-1 text-xs text-primary-dark/65">
          {seleccionado ? (
            <>
              Seleccionado:{' '}
              <strong className="font-semibold text-darkest-primary">
                {etiquetaFarmaco(seleccionado)}
              </strong>
            </>
          ) : (
            'Elegí un fármaco de la lista para asociarlo.'
          )}
        </p>
        <Button
          variant="primary"
          onPress={() => {
            onAgregar(elegido);
            setElegido('');
          }}
          isDisabled={!puedeAgregar}
        >
          {textoBoton === 'Agregar' ? (
            <Plus className="size-4" aria-hidden="true" />
          ) : (
            <Link2 className="size-4" aria-hidden="true" />
          )}
          {textoBoton}
        </Button>
      </div>
    </section>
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
  const errores = errorMessage ? (
    <p
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
    >
      {errorMessage}
    </p>
  ) : null;

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Contraindicaciones"
      description="Asociá fármacos con condiciones clínicas o con otros fármacos."
      cancelLabel="Cerrar"
    >
      <Tabs
        aria-label="Contraindicaciones"
        selectedKey={pestana}
        onSelectionChange={(key) =>
          onPestanaChange(key as PestanaContraindicacion)
        }
      >
        <Tabs.List className={CLASES_TABS}>
          <Tabs.Tab id="condicion">Fármaco × condición</Tabs.Tab>
          <Tabs.Tab id="farmaco">Fármaco × fármaco</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel id="condicion">
          {errores}
          {condiciones.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              No hay condiciones cargadas.
            </p>
          ) : (
            <div className="space-y-5">
              <section className="rounded-xl border border-border bg-pure-white p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-darkest-primary">
                      Condición
                    </h3>
                    <p className="text-xs text-primary-dark/60">
                      Elegí la condición para revisar y asociar sus fármacos
                      contraindicados.
                    </p>
                  </div>
                  <span className="rounded-full bg-pale-grey px-2.5 py-1 text-xs font-medium text-primary-dark/70">
                    {contraindicados.length} asociado
                    {contraindicados.length === 1 ? '' : 's'}
                  </span>
                </div>
                <Select
                  name="condicion"
                  label="Condición clínica"
                  value={condicionSeleccionada?.id ?? ''}
                  onChange={onCondicionChange}
                  options={condiciones.map((condicion) => ({
                    value: condicion.id,
                    label: condicion.nombre,
                  }))}
                  isDisabled={!puedeGestionar}
                />
              </section>

              <section className="rounded-xl border border-border bg-pure-white p-4">
                <h3 className="mb-3 text-sm font-semibold text-darkest-primary">
                  Fármacos contraindicados
                  {condicionSeleccionada
                    ? ` en ${condicionSeleccionada.nombre}`
                    : ''}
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

              {puedeGestionar && condicionSeleccionada ? (
                <AsociarFarmacoCard
                  key={`condicion-${condicionSeleccionada.id}`}
                  titulo="Asociar un fármaco a la condición"
                  descripcion={`El fármaco quedará contraindicado para «${condicionSeleccionada.nombre}».`}
                  textoBoton="Agregar a la condición"
                  busqueda={busquedas.en.busqueda}
                  onBusqueda={busquedas.en.onBusqueda}
                  opciones={busquedas.en.opciones}
                  pagina={busquedas.en.pagina}
                  totalPaginas={busquedas.en.totalPaginas}
                  onPagina={busquedas.en.onPagina}
                  isLoading={busquedas.en.isLoading}
                  excluidos={enExcluidos}
                  isDisabled={isSaving}
                  onAgregar={onAgregarEn}
                />
              ) : null}
            </div>
          )}
        </Tabs.Panel>

        <Tabs.Panel id="farmaco">
          {errores}
          <div className="space-y-5">
            <section className="rounded-xl border border-border bg-pure-white p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-darkest-primary">
                    Fármaco base
                  </h3>
                  <p className="text-xs text-primary-dark/60">
                    Elegí el fármaco desde el que querés revisar las parejas
                    contraindicadas.
                  </p>
                </div>
                {idFarmacoBase && base?.nombre ? (
                  <span className="bg-primary/10 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-darkest-primary">
                    <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                    {base.nombre}
                  </span>
                ) : null}
              </div>

              <SearchField
                value={busquedas.base.busqueda}
                onChange={(valor) => {
                  onFarmacoBaseChange('');
                  busquedas.base.onBusqueda(valor);
                  busquedas.base.onPagina(1);
                }}
                placeholder="Buscar el fármaco base…"
              />

              <div className="mt-2 max-h-44 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-pure-white">
                {busquedas.base.isLoading ? (
                  <p className="px-3 py-2 text-sm text-primary-dark/60">
                    Cargando…
                  </p>
                ) : busquedas.base.opciones.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-primary-dark/60">
                    No hay fármacos con esa búsqueda.
                  </p>
                ) : (
                  busquedas.base.opciones.map((opcion) => {
                    const activo = idFarmacoBase === opcion.id;
                    return (
                      <button
                        key={opcion.id}
                        type="button"
                        disabled={!puedeGestionar}
                        onClick={() =>
                          onFarmacoBaseChange(activo ? '' : opcion.id)
                        }
                        aria-pressed={activo}
                        className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                          activo
                            ? 'bg-primary/10 font-medium text-darkest-primary'
                            : 'hover:bg-primary/5'
                        }`}
                      >
                        <span
                          className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                            activo
                              ? 'border-primary-dark bg-primary-dark text-pure-white'
                              : 'border-border bg-pure-white'
                          }`}
                          aria-hidden="true"
                        >
                          {activo ? <Check className="size-3" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          {etiquetaFarmaco(opcion)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {busquedas.base.totalPaginas > 1 ? (
                <div className="mt-2 flex items-center justify-between text-xs text-primary-dark/60">
                  <Button
                    size="sm"
                    variant="ghost"
                    isDisabled={busquedas.base.pagina <= 1}
                    onPress={() =>
                      busquedas.base.onPagina(busquedas.base.pagina - 1)
                    }
                  >
                    Anterior
                  </Button>
                  <span>
                    Página {busquedas.base.pagina} de{' '}
                    {busquedas.base.totalPaginas}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    isDisabled={
                      busquedas.base.pagina >= busquedas.base.totalPaginas
                    }
                    onPress={() =>
                      busquedas.base.onPagina(busquedas.base.pagina + 1)
                    }
                  >
                    Siguiente
                  </Button>
                </div>
              ) : null}
            </section>

            {idFarmacoBase === '' ? (
              <p className="rounded-xl border border-dashed border-border bg-pale-grey/30 px-4 py-6 text-center text-sm text-primary-dark/60">
                Buscá y elegí el fármaco base para ver sus parejas
                contraindicadas.
              </p>
            ) : base?.isLoading ? (
              <p className="text-sm text-primary-dark/60">Cargando…</p>
            ) : (
              <>
                <section className="rounded-xl border border-border bg-pure-white p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-darkest-primary">
                      Fármacos relacionados
                      {base?.nombre ? ` con ${base.nombre}` : ''}
                    </h3>
                    <span className="rounded-full bg-pale-grey px-2.5 py-1 text-xs font-medium text-primary-dark/70">
                      {base?.relacionados.length ?? 0} pareja
                      {(base?.relacionados.length ?? 0) === 1 ? '' : 's'}
                    </span>
                  </div>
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
                  <AsociarFarmacoCard
                    key={`farmaco-${idFarmacoBase}`}
                    titulo="Asociar un fármaco relacionado"
                    descripcion="La contraindicación se registra para los dos fármacos."
                    textoBoton="Asociar como relacionado"
                    busqueda={busquedas.con.busqueda}
                    onBusqueda={busquedas.con.onBusqueda}
                    opciones={busquedas.con.opciones}
                    pagina={busquedas.con.pagina}
                    totalPaginas={busquedas.con.totalPaginas}
                    onPagina={busquedas.con.onPagina}
                    isLoading={busquedas.con.isLoading}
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
