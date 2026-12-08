import { Button, Tabs } from '@heroui/react';
import { Package, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { DispensarPanel } from '@/components/farmacia/DispensarPanel';
import { FarmacoFichaModal } from '@/components/farmacia/FarmacoFichaModal';
import { FarmacoFormModal } from '@/components/farmacia/FarmacoFormModal';
import { FarmacosTable } from '@/components/farmacia/FarmacosTable';
import { LoteEstadoModal } from '@/components/farmacia/LoteEstadoModal';
import { LoteFormModal } from '@/components/farmacia/LoteFormModal';
import { LotesTable } from '@/components/farmacia/LotesTable';
import { SeleccionHospital } from '@/components/hospitales/SeleccionHospital';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { useAbrirFormularioIA } from '@/context/ia-formularios';
import { useVista } from '@/context/VistaContextValue';
import { useCondiciones } from '@/hooks/useCondiciones';
import { leerRolActivo } from '@/lib/rol-activo';
import {
  useActualizarFarmaco,
  useBuscarFarmacos,
  useCrearExcipiente,
  useCrearFarmaco,
  useCrearPrincipioActivo,
  useDarDeBajaFarmaco,
  useExcipientes,
  useFarmacoDetalle,
  usePrincipiosActivos,
} from '@/hooks/useFarmacos';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import { useImagenLoteIA } from '@/hooks/useImagenLoteIA';
import { usePreferenciaImagenLotes } from '@/hooks/usePreferenciaImagenLotes';
import { useTieneRolAsignado } from '@/hooks/useTieneRolAsignado';
import {
  useActualizarLote,
  useAltaLote,
  useLotes,
  useRegistrarEstadoLote,
  useStockLoteFarmaco,
} from '@/hooks/useLotes';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { usePacientes } from '@/hooks/usePacientes';
import { useDispensarReceta, useRecetas } from '@/hooks/useRecetas';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import { aParametrosOrden } from '@/lib/tabla';
import type { CrearFarmacoRequest, FarmacoListado } from '@/types/farmaco';
import type {
  ActualizarLoteRequest,
  CrearLoteRequest,
  EstadoLote,
  Lote,
  StockLote,
} from '@/types/lote';
import type { Paciente } from '@/types/paciente';
import type { RecetaListado } from '@/types/receta';

type PestanaFarmacia = 'catalogo' | 'stock' | 'dispensar';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN_CATALOGO = [
  'nombreComercial',
  'presentacion',
  'contenido',
] as const;
const COLUMNAS_ORDEN_STOCK = [
  'farmaco',
  'cantidad',
  'disponible',
  'vencimiento',
  'estado',
] as const;

export default function Farmacia() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pestana = (searchParams.get('pestana') ?? 'stock') as PestanaFarmacia;
  const qCatalogo = searchParams.get('q') ?? '';
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const paginaCatalogo = Number(searchParams.get('paginaCatalogo') ?? '1');

  const {
    hospitalId,
    hospitales,
    isPending: isHospitalesLoading,
    setHospitalId,
    requiereSeleccion,
    esGlobal,
    puedeCambiarPorContexto,
  } = useHospitalScope();

  // Catálogo y stock tienen parámetros de orden propios: cambiar uno no debe
  // reordenar la otra tabla ni pisar su página.
  const { sortDescriptor: sortCatalogo, onSortChange: onSortCatalogo } =
    useOrdenTabla({
      columnas: COLUMNAS_ORDEN_CATALOGO,
      paramOrden: 'ordenCatalogo',
      paramDireccion: 'direccionCatalogo',
      paramPagina: 'paginaCatalogo',
    });
  const { orden: ordenCatalogo, direccion: direccionCatalogo } =
    aParametrosOrden(sortCatalogo);
  const { sortDescriptor: sortStock, onSortChange: onSortStock } =
    useOrdenTabla({
      columnas: COLUMNAS_ORDEN_STOCK,
      paramOrden: 'ordenStock',
      paramDireccion: 'direccionStock',
      paramPagina: 'pagina',
    });
  const { orden: ordenStock, direccion: direccionStock } =
    aParametrosOrden(sortStock);

  const tienePermiso = useTienePermiso();
  const puedeGestionarFarmacos = tienePermiso('farmacos.gestionar');
  const puedeVerLotes = tienePermiso('lotes.ver');
  const puedeRecibir = tienePermiso('lotes.recibir');
  const puedeDarDeBaja = tienePermiso('lotes.dar_de_baja');
  const puedeVerRecetas = tienePermiso('recetas.ver');
  const puedeVerDispensar = tienePermiso('recetas.dispensar');
  // Edición y baja del catálogo global: solo la vista SUPER_ADMIN sin hospital.
  const { vistaActiva } = useVista();
  const esSuperAdminGlobal =
    vistaActiva?.nombre === 'SUPER_ADMIN' && vistaActiva.idHospital === null;

  // ---- Catálogo ----
  const [busquedaLocal, setBusquedaLocal] = useState(qCatalogo);
  const catalogoActivo = pestana === 'catalogo';
  const [ficha, setFicha] = useState<FarmacoListado | null>(null);
  // Alta y edición comparten el formulario; el `key` lo remonta al cambiar.
  const [form, setForm] = useState<
    { modo: 'alta' } | { modo: 'edicion'; farmaco: FarmacoListado } | null
  >(null);
  const formCatalogoAbierto = catalogoActivo && Boolean(form);
  const busqueda = useBuscarFarmacos(qCatalogo, {
    permitirVacio: true,
    pagina: paginaCatalogo,
    porPagina: POR_PAGINA,
    orden: ordenCatalogo,
    direccion: direccionCatalogo,
    enabled: catalogoActivo && puedeGestionarFarmacos,
  });
  const detalle = useFarmacoDetalle(ficha?.id ?? null, {
    enabled: catalogoActivo && puedeGestionarFarmacos,
  });
  const crearFarmaco = useCrearFarmaco();
  const actualizarFarmaco = useActualizarFarmaco();
  const darDeBajaFarmaco = useDarDeBajaFarmaco();
  const crearPrincipioActivo = useCrearPrincipioActivo();
  const crearExcipiente = useCrearExcipiente();
  const [farmacoBaja, setFarmacoBaja] = useState<FarmacoListado | null>(null);
  const detalleEditar = useFarmacoDetalle(
    form?.modo === 'edicion' ? form.farmaco.id : null,
    { enabled: catalogoActivo && puedeGestionarFarmacos },
  );

  const { principiosActivos } = usePrincipiosActivos({
    enabled: formCatalogoAbierto,
  });
  const { excipientes } = useExcipientes({ enabled: formCatalogoAbierto });
  const { condiciones } = useCondiciones({
    enabled: formCatalogoAbierto,
  });
  const [busquedaCon, setBusquedaCon] = useState('');
  const [paginaCon, setPaginaCon] = useState(1);
  const con = useBuscarFarmacos(busquedaCon, {
    permitirVacio: formCatalogoAbierto,
    pagina: paginaCon,
    porPagina: 5,
    enabled: formCatalogoAbierto,
  });

  // ---- Stock ----
  const qStock = searchParams.get('qStock') ?? '';
  const rolActivoSincronizado =
    vistaActiva !== null && leerRolActivo() === vistaActiva.id;
  const stockHabilitado =
    pestana === 'stock' &&
    puedeVerLotes &&
    !!hospitalId &&
    rolActivoSincronizado;
  const lotes = useLotes({
    hospitalId: stockHabilitado ? hospitalId : '',
    q: qStock || undefined,
    orden: ordenStock,
    direccion: direccionStock,
    pagina: pagina || 1,
    porPagina: POR_PAGINA,
  });
  const altaLote = useAltaLote();
  const actualizarLote = useActualizarLote();
  const estadoLote = useRegistrarEstadoLote();
  const [loteFormAbierto, setLoteFormAbierto] = useState(false);
  /** Remonta la modal solo al abrirla, no cuando cambia la búsqueda por GTIN. */
  const [formLoteVersion, setFormLoteVersion] = useState(0);
  const [loteEditar, setLoteEditar] = useState<Lote | null>(null);
  const [farmacoPrecargadoLote, setFarmacoPrecargadoLote] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [loteBaja, setLoteBaja] = useState<Lote | null>(null);
  const [loteDescartar, setLoteDescartar] = useState<Lote | null>(null);
  const [busquedaLote, setBusquedaLote] = useState('');
  const [paginaLote, setPaginaLote] = useState(1);
  const farmacosLote = useBuscarFarmacos(busquedaLote, {
    permitirVacio: true,
    pagina: paginaLote,
    porPagina: 5,
    enabled:
      loteFormAbierto && puedeRecibir && !loteEditar && !farmacoPrecargadoLote,
  });
  const { habilitado: imagenLotesHabilitada } = usePreferenciaImagenLotes();
  const tieneRolFarmaceuta = useTieneRolAsignado('FARMACEUTA');
  const imagenLotesIAHabilitada =
    imagenLotesHabilitada &&
    tieneRolFarmaceuta &&
    loteFormAbierto &&
    puedeRecibir &&
    !loteEditar;
  const imagenLoteIA = useImagenLoteIA(imagenLotesIAHabilitada);
  const { limpiar: limpiarImagenIA } = imagenLoteIA;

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

  // La búsqueda y la paginación del catálogo usan parámetros propios: la página
  // del Stock vive en `pagina` y no debe tocarse al buscar en el catálogo.
  function buscarCatalogo(valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor) {
      next.set('q', valor);
    } else {
      next.delete('q');
    }
    next.delete('paginaCatalogo');
    setSearchParams(next, { replace: true });
  }

  function cambiarPaginaCatalogo(valor: number) {
    const next = new URLSearchParams(searchParams);
    if (valor > 1) {
      next.set('paginaCatalogo', String(valor));
    } else {
      next.delete('paginaCatalogo');
    }
    setSearchParams(next, { replace: true });
  }

  function cerrarFormFarmaco() {
    setForm(null);
    crearFarmaco.reset();
    actualizarFarmaco.reset();
  }

  function abrirFormFarmaco() {
    setForm({ modo: 'alta' });
  }

  // Cada formulario vive en una pestaña distinta: la carga guiada cambia la
  // pestaña primero y luego abre el alta, igual que el botón de la pantalla.
  useAbrirFormularioIA('farmaco', () => {
    if (!puedeGestionarFarmacos) return;
    setParam('pestana', 'catalogo');
    abrirFormFarmaco();
  });
  useAbrirFormularioIA('lote', () => {
    if (!puedeRecibir) return;
    setParam('pestana', 'stock');
    abrirAltaLote();
  });

  function abrirEdicionFarmaco(farmaco: FarmacoListado) {
    setForm({ modo: 'edicion', farmaco });
  }

  async function enviarFarmaco(payload: CrearFarmacoRequest) {
    try {
      if (form?.modo === 'edicion') {
        await actualizarFarmaco.mutateAsync({
          id: form.farmaco.id,
          payload,
        });
      } else {
        await crearFarmaco.mutateAsync(payload);
      }
      cerrarFormFarmaco();
    } catch {
      // El error ya quedó en la mutación: se muestra en el form y en el toast.
    }
  }

  function confirmarBajaFarmaco() {
    if (!farmacoBaja) return;
    darDeBajaFarmaco.mutate(farmacoBaja.id, {
      onSuccess: () => setFarmacoBaja(null),
    });
  }

  function cerrarFormLote() {
    setLoteFormAbierto(false);
    setLoteEditar(null);
    setFarmacoPrecargadoLote(null);
    setBusquedaLote('');
    altaLote.reset();
    actualizarLote.reset();
    limpiarImagenIA();
    setFormLoteVersion((version) => version + 1);
  }

  function abrirAltaLote(farmaco?: { id: string; nombre: string }) {
    setLoteEditar(null);
    if (farmaco) {
      setFarmacoPrecargadoLote({ id: farmaco.id, label: farmaco.nombre });
    } else {
      setFarmacoPrecargadoLote(null);
    }
    // No precargar búsqueda/código/fechas: solo el fármaco sugerido.
    setBusquedaLote('');
    setPaginaLote(1);
    altaLote.reset();
    limpiarImagenIA();
    setFormLoteVersion((version) => version + 1);
    setLoteFormAbierto(true);
  }

  function abrirEditarLote(lote: Lote) {
    setLoteEditar(lote);
    setFarmacoPrecargadoLote({ id: lote.idFarmaco, label: lote.farmacoNombre });
    setBusquedaLote('');
    setPaginaLote(1);
    actualizarLote.reset();
    limpiarImagenIA();
    setFormLoteVersion((version) => version + 1);
    setLoteFormAbierto(true);
  }

  async function guardarLote(payload: CrearLoteRequest) {
    try {
      if (loteEditar) {
        const actualizarPayload: ActualizarLoteRequest = {
          hospitalId: payload.hospitalId,
          codigoLote: payload.codigoLote,
          fechaFabricacion: payload.fechaFabricacion,
          fechaVencimiento: payload.fechaVencimiento,
          cantidad: payload.cantidad,
        };
        await actualizarLote.mutateAsync({
          id: loteEditar.id,
          payload: actualizarPayload,
        });
      } else {
        await altaLote.mutateAsync(payload);
      }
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

  // ---- Dispensación (por DNI) ----
  const [dniBuscado, setDniBuscado] = useState('');
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [receta, setReceta] = useState<RecetaListado | null>(null);
  const [lote, setLote] = useState<StockLote | null>(null);

  const buscandoPorDni = dniBuscado !== '';
  const pacientes = usePacientes(
    { search: dniBuscado, pagina: 1, porPagina: 10 },
    { enabled: buscandoPorDni },
  );
  // Sin paciente elegido o sin permisos necesarios, no consultar recetas.
  // Dispensar requiere ver recetas y poder dispensar; stock de lote requiere lotes.ver.
  const recetasHabilitadas =
    pestana === 'dispensar' &&
    puedeVerDispensar &&
    puedeVerRecetas &&
    !!paciente;
  const recetas = useRecetas({
    ...(recetasHabilitadas ? {} : { hospitalId: '' }),
    pagina: 1,
    porPagina: 50,
    idPaciente: recetasHabilitadas ? paciente?.idPersona : undefined,
    estado: 'disponible',
    soloVigentes: true,
  });
  const stockHabilitadoDispensar =
    pestana === 'dispensar' &&
    puedeVerDispensar &&
    puedeVerLotes &&
    !!hospitalId &&
    !!receta?.idFarmaco;
  const stock = useStockLoteFarmaco(
    stockHabilitadoDispensar ? hospitalId : '',
    stockHabilitadoDispensar ? receta?.idFarmaco : null,
  );
  const dispensar = useDispensarReceta();

  function buscarPaciente(dni: string) {
    setDniBuscado(dni.trim());
    setPaciente(null);
    setReceta(null);
    setLote(null);
  }

  function seleccionarPaciente(siguiente: Paciente) {
    setPaciente(siguiente);
    setReceta(null);
    setLote(null);
  }

  function cambiarPaciente() {
    setPaciente(null);
    setReceta(null);
    setLote(null);
  }

  function seleccionarReceta(siguiente: RecetaListado) {
    setReceta(siguiente);
    setLote(null);
  }

  async function confirmarDispensacion(cantidad: number) {
    if (!receta || !lote) return;
    try {
      await dispensar.mutateAsync({
        id: receta.id,
        payload: { hospitalId, idLote: lote.id, cantidad },
      });
      setReceta(null);
      setLote(null);
    } catch {
      // El error ya quedó en la mutación: se muestra en el panel y en el toast.
    }
  }

  const pestanaRequiereHospital =
    pestana === 'stock' || pestana === 'dispensar';
  void pestanaRequiereHospital;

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
        <Tabs.List className="w-full gap-1 rounded-xl border border-border bg-pale-grey/60 p-1 *:rounded-lg *:px-4 *:py-2 *:text-sm *:font-medium *:text-primary-dark/60 *:transition-colors *:hover:text-primary-dark *:data-[selected=true]:bg-pure-white *:data-[selected=true]:text-primary-dark *:data-[selected=true]:shadow-sm">
          <Tabs.Tab id="stock">Stock</Tabs.Tab>
          {puedeVerDispensar ? (
            <Tabs.Tab id="dispensar">Dispensar</Tabs.Tab>
          ) : null}
          <Tabs.Tab id="catalogo">Catálogo</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel id="catalogo" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <SearchField
                value={busquedaLocal}
                onChange={setBusquedaLocal}
                onSearch={buscarCatalogo}
                placeholder="Buscar por nombre, GTIN, presentación o laboratorio…"
                className="min-w-72"
              />
              {puedeGestionarFarmacos ? (
                <Button variant="primary" onPress={abrirFormFarmaco}>
                  <Plus className="size-4" aria-hidden="true" />
                  Nuevo fármaco
                </Button>
              ) : null}
            </div>
          </div>

          <FarmacosTable
            farmacos={busqueda.farmacos}
            isLoading={busqueda.isPending}
            isError={busqueda.isError}
            onVerFicha={(farmaco) => setFicha(farmaco)}
            puedeAdministrar={esSuperAdminGlobal}
            onEditar={abrirEdicionFarmaco}
            onDarDeBaja={setFarmacoBaja}
            sortDescriptor={sortCatalogo}
            onSortChange={onSortCatalogo}
          />

          {busqueda.totalPaginas > 1 ? (
            <Pagination
              pagina={paginaCatalogo}
              totalPaginas={busqueda.totalPaginas}
              isLoading={busqueda.isPending}
              onPageChange={cambiarPaginaCatalogo}
              renderInfo={(paginaActual, totalPaginas) =>
                `Página ${paginaActual} de ${totalPaginas} · ${busqueda.total} fármacos`
              }
            />
          ) : null}

          <FarmacoFichaModal
            isOpen={ficha !== null}
            onOpenChange={(abierto) => {
              if (!abierto) setFicha(null);
            }}
            detalle={detalle.detalle}
            isLoading={detalle.isPending}
          />

          {form === null || form.modo === 'alta' || detalleEditar.detalle ? (
            <FarmacoFormModal
              key={
                form
                  ? form.modo === 'edicion'
                    ? `edicion-${form.farmaco.id}`
                    : 'alta'
                  : 'cerrado'
              }
              isOpen={form !== null}
              onOpenChange={(abierto) => {
                if (!abierto) cerrarFormFarmaco();
              }}
              farmaco={form?.modo === 'edicion' ? detalleEditar.detalle : null}
              isSubmitting={
                form?.modo === 'edicion'
                  ? actualizarFarmaco.isPending
                  : crearFarmaco.isPending
              }
              errores={erroresPorCampo(
                form?.modo === 'edicion'
                  ? actualizarFarmaco.error
                  : crearFarmaco.error,
              )}
              onCrearPrincipioActivo={(nombre) =>
                crearPrincipioActivo.mutateAsync({ nombre })
              }
              onCrearExcipiente={(nombre) =>
                crearExcipiente.mutateAsync({ nombre })
              }
              principiosActivos={principiosActivos}
              excipientes={excipientes}
              condiciones={condiciones}
              busquedaCon={{
                busqueda: busquedaCon,
                onBusqueda: (v) => {
                  setBusquedaCon(v);
                  setPaginaCon(1);
                },
                opciones: con.farmacos,
                pagina: paginaCon,
                totalPaginas: con.totalPaginas,
                onPagina: setPaginaCon,
                isLoading: con.isPending,
              }}
              onSubmit={(payload) => void enviarFarmaco(payload)}
            />
          ) : null}

          <Modal
            isOpen={farmacoBaja !== null}
            onOpenChange={(abierto) => {
              if (!abierto) setFarmacoBaja(null);
            }}
            title="Dar de baja el fármaco"
            description={`${farmacoBaja?.nombreComercial ?? ''} deja de aparecer en el catálogo activo.`}
            isLoading={darDeBajaFarmaco.isPending}
            isError={darDeBajaFarmaco.isError}
            errorMessage={mensajeDeError(darDeBajaFarmaco.error)}
            confirmLabel="Dar de baja"
            confirmVariant="danger-soft"
            onConfirm={confirmarBajaFarmaco}
          >
            <p className="text-sm text-primary-dark/70">
              La baja es lógica: el fármaco deja de ofrecerse pero no se borra
              del sistema.
            </p>
          </Modal>
        </Tabs.Panel>

        <Tabs.Panel id="stock" className="space-y-6">
          {!puedeVerLotes ? (
            <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
              Tu rol actual no tiene permiso para ver el stock de lotes.
            </p>
          ) : requiereSeleccion ? (
            <SeleccionHospital
              hospitales={hospitales}
              isLoading={isHospitalesLoading}
              onSelect={(id) => setHospitalId(id)}
              titulo="Elegí un hospital para ver el stock"
            />
          ) : !hospitalId ? (
            <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
              {isHospitalesLoading
                ? 'Cargando hospitales...'
                : 'No hay un hospital disponible para esta sección.'}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                  <SearchField
                    value={qStock}
                    onChange={(valor) => setParam('qStock', valor)}
                    placeholder="Buscar por fármaco, GTIN o código de lote…"
                    className="max-w-sm min-w-72"
                  />
                  {puedeRecibir ? (
                    <Button
                      variant="primary"
                      isDisabled={!hospitalId || requiereSeleccion}
                      onPress={() => abrirAltaLote()}
                    >
                      <Package className="size-4" aria-hidden="true" />
                      Recibir lote
                    </Button>
                  ) : null}
                </div>
                <HospitalScopeSelect
                  hospitales={hospitales}
                  value={hospitalId}
                  onChange={(id) => {
                    setHospitalId(id);
                    setReceta(null);
                    setLote(null);
                  }}
                  isLoading={isHospitalesLoading}
                  esGlobal={esGlobal}
                  puedeCambiarPorContexto={puedeCambiarPorContexto}
                  className="w-full sm:w-[22rem] lg:w-[28rem]"
                />
              </div>
              <LotesTable
                lotes={lotes.data.filas}
                isLoading={lotes.isPending}
                isError={lotes.isError}
                errorMessage={mensajeDeError(lotes.error)}
                onRetry={() => void lotes.refetch()}
                puedeRecibir={puedeRecibir}
                puedeDarDeBaja={puedeDarDeBaja}
                onAgregarLote={(grupo) =>
                  abrirAltaLote({
                    id: grupo.idFarmaco,
                    nombre: grupo.farmacoNombre,
                  })
                }
                onEditarLote={abrirEditarLote}
                onDarDeBaja={setLoteBaja}
                onDescartar={setLoteDescartar}
                sortDescriptor={sortStock}
                onSortChange={onSortStock}
              />

              {lotes.data.totalPaginas > 1 ? (
                <Pagination
                  pagina={lotes.data.pagina}
                  totalPaginas={lotes.data.totalPaginas}
                  isLoading={lotes.isPending}
                  onPageChange={(valor) =>
                    setParam('pagina', String(valor), false)
                  }
                  renderInfo={(lotePagina, totalPaginas) =>
                    `Página ${lotePagina} de ${totalPaginas} · ${lotes.data.total} lotes`
                  }
                />
              ) : null}
            </>
          )}

          <LoteFormModal
            key={
              loteFormAbierto
                ? `${loteEditar ? `editar-${loteEditar.id}` : 'nuevo'}-${formLoteVersion}`
                : 'cerrado'
            }
            isOpen={loteFormAbierto}
            onOpenChange={(abierto) => {
              if (!abierto) cerrarFormLote();
            }}
            hospitalId={hospitalId}
            lote={loteEditar}
            farmacos={farmacosLote.farmacos}
            busqueda={busquedaLote}
            onBusqueda={(v) => {
              // Al buscar (por nombre o por el GTIN leído) se descarta la
              // precarga: el usuario está eligiendo el fármaco del lote.
              if (v) setFarmacoPrecargadoLote(null);
              setBusquedaLote(v);
              setPaginaLote(1);
            }}
            pagina={paginaLote}
            totalPaginas={farmacosLote.totalPaginas}
            onPagina={setPaginaLote}
            isLoading={farmacosLote.isPending}
            farmacoPrecargado={farmacoPrecargadoLote}
            isSubmitting={altaLote.isPending || actualizarLote.isPending}
            errorMessage={mensajeDeError(
              altaLote.error ?? actualizarLote.error,
            )}
            onSubmit={(payload) => void guardarLote(payload)}
            iaHabilitada={imagenLotesIAHabilitada}
            camposIA={imagenLoteIA.campos}
            errorIA={imagenLoteIA.error}
            isLeyendoIA={imagenLoteIA.isLoading}
            iaSinModelo={imagenLoteIA.sinModelo}
            onLeerImagen={(archivo) => imagenLoteIA.leer(archivo, hospitalId)}
            onLimpiarIA={limpiarImagenIA}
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
        </Tabs.Panel>

        {puedeVerDispensar ? (
          <Tabs.Panel id="dispensar" className="space-y-6">
            {!hospitalId ? (
              <SeleccionHospital
                hospitales={hospitales}
                isLoading={isHospitalesLoading}
                onSelect={(id) => setHospitalId(id)}
                titulo="Elegí un hospital para dispensar"
              />
            ) : (
              <>
                <div className="flex justify-end">
                  <HospitalScopeSelect
                    hospitales={hospitales}
                    value={hospitalId}
                    onChange={(id) => {
                      setHospitalId(id);
                      setReceta(null);
                      setLote(null);
                    }}
                    isLoading={isHospitalesLoading}
                    esGlobal={esGlobal}
                    puedeCambiarPorContexto={puedeCambiarPorContexto}
                    className="w-full sm:w-[22rem] lg:w-[28rem]"
                  />
                </div>
                <DispensarPanel
                  pacientes={pacientes.data.filas}
                  buscandoPacientes={buscandoPorDni && pacientes.isPending}
                  buscoPacientes={buscandoPorDni}
                  paciente={paciente}
                  onBuscar={buscarPaciente}
                  onSeleccionarPaciente={seleccionarPaciente}
                  onCambiarPaciente={cambiarPaciente}
                  recetas={recetas.data.filas}
                  cargandoRecetas={paciente !== null && recetas.isPending}
                  errorRecetas={
                    paciente !== null && (recetas.isError || !puedeVerRecetas)
                  }
                  errorRecetasMessage={
                    !puedeVerRecetas
                      ? 'Tu rol actual no tiene permiso para ver recetas.'
                      : mensajeDeError(recetas.error)
                  }
                  receta={receta}
                  onSeleccionarReceta={seleccionarReceta}
                  lotes={stock.lotes}
                  cargandoLotes={
                    receta !== null && puedeVerLotes && stock.isPending
                  }
                  errorLotes={
                    receta !== null && (stock.isError || !puedeVerLotes)
                  }
                  errorLotesMessage={
                    !puedeVerLotes
                      ? 'Tu rol actual no tiene permiso para ver el stock de lotes.'
                      : mensajeDeError(stock.error)
                  }
                  lote={lote}
                  onSeleccionarLote={(fila) => {
                    setLote(fila);
                    dispensar.reset();
                  }}
                  enviando={dispensar.isPending}
                  errorMessage={mensajeDeError(dispensar.error)}
                  onConfirmar={(cantidad) =>
                    void confirmarDispensacion(cantidad)
                  }
                />
              </>
            )}
          </Tabs.Panel>
        ) : null}
      </Tabs>
    </section>
  );
}
