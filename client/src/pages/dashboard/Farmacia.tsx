import { Button, Tabs } from '@heroui/react';
import { Package, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { FarmacoFichaModal } from '@/components/farmacia/FarmacoFichaModal';
import { FarmacoFormModal } from '@/components/farmacia/FarmacoFormModal';
import { FarmacosTable } from '@/components/farmacia/FarmacosTable';
import { LoteEstadoModal } from '@/components/farmacia/LoteEstadoModal';
import { LoteFormModal } from '@/components/farmacia/LoteFormModal';
import { LotesTable } from '@/components/farmacia/LotesTable';
import { RetiroModal } from '@/components/farmacia/RetiroModal';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { useCondiciones } from '@/hooks/useCondiciones';
import {
  useBuscarFarmacos,
  useCrearFarmaco,
  useExcipientes,
  useFarmacoDetalle,
  usePrincipiosActivos,
} from '@/hooks/useFarmacos';
import {
  useAltaLote,
  useLotes,
  useRegistrarEstadoLote,
  useRegistrarRetiro,
} from '@/hooks/useLotes';
import { useHospitales } from '@/hooks/useUsuarios';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import type { CrearFarmacoRequest, FarmacoListado } from '@/types/farmaco';
import type {
  CrearLoteRequest,
  EstadoLote,
  Lote,
  RegistrarRetiroRequest,
} from '@/types/lote';

type PestanaFarmacia = 'catalogo' | 'stock';

const POR_PAGINA = 20;

export default function Farmacia() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pestana = (searchParams.get('pestana') ??
    'catalogo') as PestanaFarmacia;
  const hospitalId = searchParams.get('hospitalId') ?? '';
  const qCatalogo = searchParams.get('q') ?? '';
  const pagina = Number(searchParams.get('pagina') ?? '1');

  const tienePermiso = useTienePermiso();
  const puedeGestionarFarmacos = tienePermiso('farmacos.gestionar');
  const puedeRecibir = tienePermiso('lotes.recibir');
  const puedeDespachar = tienePermiso('lotes.despachar');
  const puedeDarDeBaja = tienePermiso('lotes.dar_de_baja');

  const { hospitales, isPending: isHospitalesLoading } = useHospitales();

  // ---- Catálogo ----
  const [busquedaLocal, setBusquedaLocal] = useState(qCatalogo);
  const busqueda = useBuscarFarmacos(qCatalogo);
  const [ficha, setFicha] = useState<FarmacoListado | null>(null);
  const detalle = useFarmacoDetalle(ficha?.id ?? null);
  const [formAbierto, setFormAbierto] = useState(false);
  const crearFarmaco = useCrearFarmaco();

  const { principiosActivos } = usePrincipiosActivos();
  const { excipientes } = useExcipientes();
  const { condiciones } = useCondiciones();
  const [busquedaCon, setBusquedaCon] = useState('');
  const con = useBuscarFarmacos(busquedaCon);

  // ---- Stock ----
  const lotes = useLotes({
    hospitalId,
    pagina: pagina || 1,
    porPagina: POR_PAGINA,
  });
  const altaLote = useAltaLote();
  const estadoLote = useRegistrarEstadoLote();
  const retiro = useRegistrarRetiro();
  const [loteFormAbierto, setLoteFormAbierto] = useState(false);
  const [loteBaja, setLoteBaja] = useState<Lote | null>(null);
  const [loteDescartar, setLoteDescartar] = useState<Lote | null>(null);
  const [loteRetiro, setLoteRetiro] = useState<Lote | null>(null);
  const [busquedaLote, setBusquedaLote] = useState('');
  const farmacosLote = useBuscarFarmacos(busquedaLote);
  // Nombres de fármacos vistos por la página (ficha, alta de lote): el listado
  // de lotes solo trae `idFarmaco`, y `GET /farmacos` exige un término.
  const [nombresConocidos, setNombresConocidos] = useState<FarmacoListado[]>(
    [],
  );

  function recordarFarmaco(farmaco: FarmacoListado | undefined) {
    if (!farmaco) return;
    setNombresConocidos((prev) =>
      prev.some((actual) => actual.id === farmaco.id)
        ? prev
        : [...prev, farmaco],
    );
  }

  const nombresFarmacos = useMemo(
    () => new Map(nombresConocidos.map((f) => [f.id, f.nombreComercial])),
    [nombresConocidos],
  );

  // Con un solo hospital no hay selector: se elige solo para que el Stock
  // tenga ámbito y la tabla pueda consultar.
  useEffect(() => {
    if (pestana !== 'stock' || hospitalId || hospitales.length === 0) return;
    const next = new URLSearchParams(searchParams);
    next.set('hospitalId', hospitales[0].id);
    setSearchParams(next, { replace: true });
  }, [pestana, hospitalId, hospitales, searchParams, setSearchParams]);

  function setParam(nombre: string, valor: string, reiniciarPagina = true) {
    const next = new URLSearchParams(searchParams);
    if (valor) {
      next.set(nombre, valor);
    } else {
      next.delete(nombre);
    }
    if (reiniciarPagina) {
      next.delete('pagina');
    }
    setSearchParams(next, { replace: true });
  }

  function cerrarFormFarmaco() {
    setFormAbierto(false);
    crearFarmaco.reset();
  }

  async function enviarFarmaco(payload: CrearFarmacoRequest) {
    try {
      await crearFarmaco.mutateAsync(payload);
      cerrarFormFarmaco();
    } catch {
      // El error ya quedó en la mutación: se muestra en el form y en el toast.
    }
  }

  function cerrarFormLote() {
    setLoteFormAbierto(false);
    altaLote.reset();
  }

  async function recibirLote(payload: CrearLoteRequest) {
    try {
      recordarFarmaco(
        farmacosLote.farmacos.find(
          (farmaco) => farmaco.id === payload.idFarmaco,
        ),
      );
      await altaLote.mutateAsync(payload);
      cerrarFormLote();
    } catch {
      // El error ya quedó en la mutación: se muestra en el form y en el toast.
    }
  }

  function confirmarBaja(estado: EstadoLote) {
    if (!loteBaja) return;
    estadoLote.mutate(
      { id: loteBaja.id, payload: { hospitalId, estado } },
      { onSuccess: () => setLoteBaja(null) },
    );
  }

  function confirmarDescartar() {
    if (!loteDescartar) return;
    estadoLote.mutate(
      {
        id: loteDescartar.id,
        payload: { hospitalId, estado: 'descartado' },
      },
      { onSuccess: () => setLoteDescartar(null) },
    );
  }

  function cerrarRetiro() {
    setLoteRetiro(null);
    retiro.reset();
  }

  async function enviarRetiro(payload: RegistrarRetiroRequest) {
    try {
      await retiro.mutateAsync({ id: loteRetiro?.id ?? '', payload });
      cerrarRetiro();
    } catch {
      // El error ya quedó en la mutación: se muestra en el form y en el toast.
    }
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Farmacia</h1>
          <p className="text-sm text-primary-dark/60">
            Catálogo global de fármacos y stock de lotes por hospital.
          </p>
        </div>
      </header>

      <Tabs
        aria-label="Farmacia"
        selectedKey={pestana}
        onSelectionChange={(key) => setParam('pestana', String(key))}
      >
        <Tabs.List>
          <Tabs.Tab id="catalogo">Catálogo</Tabs.Tab>
          <Tabs.Tab id="stock">Stock</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel id="catalogo" className="space-y-6">
          <div className="flex flex-wrap items-end gap-3">
            <SearchField
              value={busquedaLocal}
              onChange={setBusquedaLocal}
              onSearch={(valor) => setParam('q', valor)}
              placeholder="Buscar por nombre, presentación o laboratorio…"
              className="min-w-72"
            />
            {puedeGestionarFarmacos ? (
              <Button variant="primary" onPress={() => setFormAbierto(true)}>
                <Plus className="size-4" aria-hidden="true" />
                Nuevo fármaco
              </Button>
            ) : null}
          </div>

          <FarmacosTable
            farmacos={busqueda.farmacos}
            isLoading={busqueda.isPending}
            isError={busqueda.isError}
            onVerFicha={(farmaco) => {
              recordarFarmaco(farmaco);
              setFicha(farmaco);
            }}
          />

          <FarmacoFichaModal
            isOpen={ficha !== null}
            onOpenChange={(abierto) => {
              if (!abierto) setFicha(null);
            }}
            detalle={detalle.detalle}
            isLoading={detalle.isPending}
          />

          <FarmacoFormModal
            isOpen={formAbierto}
            onOpenChange={(abierto) => {
              if (!abierto) cerrarFormFarmaco();
            }}
            isSubmitting={crearFarmaco.isPending}
            errores={erroresPorCampo(crearFarmaco.error)}
            principiosActivos={principiosActivos}
            excipientes={excipientes}
            condiciones={condiciones}
            busquedaCon={{
              busqueda: busquedaCon,
              onBusqueda: setBusquedaCon,
              opciones: con.farmacos,
            }}
            onSubmit={(payload) => void enviarFarmaco(payload)}
          />
        </Tabs.Panel>

        <Tabs.Panel id="stock" className="space-y-6">
          <div className="flex flex-wrap items-end gap-3">
            <HospitalScopeSelect
              hospitales={hospitales}
              value={hospitalId}
              onChange={(id) => setParam('hospitalId', id)}
              isLoading={isHospitalesLoading}
              className="w-64"
            />
            {puedeRecibir ? (
              <Button
                variant="primary"
                isDisabled={!hospitalId}
                onPress={() => setLoteFormAbierto(true)}
              >
                <Package className="size-4" aria-hidden="true" />
                Recibir lote
              </Button>
            ) : null}
          </div>

          {!hospitalId ? (
            <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
              {isHospitalesLoading
                ? 'Cargando hospitales...'
                : 'Elegí un hospital para ver su stock.'}
            </p>
          ) : (
            <LotesTable
              lotes={lotes.data.filas}
              nombresFarmacos={nombresFarmacos}
              isLoading={lotes.isPending}
              isError={lotes.isError}
              onRetry={() => void lotes.refetch()}
              puedeDespachar={puedeDespachar}
              puedeDarDeBaja={puedeDarDeBaja}
              onDespachar={setLoteRetiro}
              onDarDeBaja={setLoteBaja}
              onDescartar={setLoteDescartar}
            />
          )}

          {lotes.data.totalPaginas > 1 ? (
            <Pagination
              pagina={lotes.data.pagina}
              totalPaginas={lotes.data.totalPaginas}
              isLoading={lotes.isPending}
              onPageChange={(valor) => setParam('pagina', String(valor), false)}
              renderInfo={(lotePagina, totalPaginas) =>
                `Página ${lotePagina} de ${totalPaginas} · ${lotes.data.total} lotes`
              }
            />
          ) : null}

          <LoteFormModal
            isOpen={loteFormAbierto}
            onOpenChange={(abierto) => {
              if (!abierto) cerrarFormLote();
            }}
            hospitalId={hospitalId}
            farmacos={farmacosLote.farmacos}
            busqueda={busquedaLote}
            onBusqueda={setBusquedaLote}
            isSubmitting={altaLote.isPending}
            errorMessage={mensajeDeError(altaLote.error)}
            onSubmit={(payload) => void recibirLote(payload)}
          />

          <LoteEstadoModal
            lote={loteBaja}
            isOpen={loteBaja !== null}
            onOpenChange={(abierto) => {
              if (!abierto) setLoteBaja(null);
            }}
            titulo="Dar de baja lote"
            confirmLabel="Confirmar baja"
            opciones={[
              { value: 'vencido', label: 'Vencido' },
              { value: 'defectuoso', label: 'Defectuoso' },
            ]}
            isSubmitting={estadoLote.isPending}
            errorMessage={mensajeDeError(estadoLote.error)}
            onSubmit={confirmarBaja}
          />

          <LoteEstadoModal
            lote={loteDescartar}
            isOpen={loteDescartar !== null}
            onOpenChange={(abierto) => {
              if (!abierto) setLoteDescartar(null);
            }}
            titulo="Descartar lote"
            confirmLabel="Descartar lote"
            descripcion="El lote queda fuera de circulación y no puede volver al stock."
            opciones={[{ value: 'descartado', label: 'Descartado' }]}
            isSubmitting={estadoLote.isPending}
            errorMessage={mensajeDeError(estadoLote.error)}
            onSubmit={() => confirmarDescartar()}
          />

          <RetiroModal
            lote={loteRetiro}
            isOpen={loteRetiro !== null}
            onOpenChange={(abierto) => {
              if (!abierto) cerrarRetiro();
            }}
            hospitalId={hospitalId}
            isSubmitting={retiro.isPending}
            errorMessage={mensajeDeError(retiro.error)}
            onSubmit={(payload) => void enviarRetiro(payload)}
          />
        </Tabs.Panel>
      </Tabs>
    </section>
  );
}
