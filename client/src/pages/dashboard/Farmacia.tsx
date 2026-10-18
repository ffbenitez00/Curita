import { Button, Tabs } from '@heroui/react';
import { Package, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { DispensarPanel } from '@/components/farmacia/DispensarPanel';
import { FarmacoFichaModal } from '@/components/farmacia/FarmacoFichaModal';
import { FarmacoFormModal } from '@/components/farmacia/FarmacoFormModal';
import { FarmacosTable } from '@/components/farmacia/FarmacosTable';
import { LoteEstadoModal } from '@/components/farmacia/LoteEstadoModal';
import { LoteFormModal } from '@/components/farmacia/LoteFormModal';
import { LotesTable } from '@/components/farmacia/LotesTable';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { useVista } from '@/context/VistaContextValue';
import { useCondiciones } from '@/hooks/useCondiciones';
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
import {
  useAltaLote,
  useLotes,
  useRegistrarEstadoLote,
  useStockLoteFarmaco,
} from '@/hooks/useLotes';
import { usePacientes } from '@/hooks/usePacientes';
import { useDispensarReceta, useRecetas } from '@/hooks/useRecetas';
import { useHospitales } from '@/hooks/useUsuarios';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import type { CrearFarmacoRequest, FarmacoListado } from '@/types/farmaco';
import type {
  CrearLoteRequest,
  EstadoLote,
  Lote,
  StockLote,
} from '@/types/lote';
import type { Paciente } from '@/types/paciente';
import type { RecetaListado } from '@/types/receta';

type PestanaFarmacia = 'catalogo' | 'stock' | 'dispensar';

const POR_PAGINA = 20;

export default function Farmacia() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pestana = (searchParams.get('pestana') ??
    'catalogo') as PestanaFarmacia;
  const hospitalId = searchParams.get('hospitalId') ?? '';
  const qCatalogo = searchParams.get('q') ?? '';
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const paginaCatalogo = Number(searchParams.get('paginaCatalogo') ?? '1');

  const tienePermiso = useTienePermiso();
  const puedeGestionarFarmacos = tienePermiso('farmacos.gestionar');
  const puedeRecibir = tienePermiso('lotes.recibir');
  const puedeDarDeBaja = tienePermiso('lotes.dar_de_baja');
  // La dispensación por receta la habilita `recetas.dispensar` (FARMACEUTA,
  // HOSPITAL_ADMIN y SUPER_ADMIN). Los lotes no se dispensan por sí solos.
  const puedeVerDispensar = tienePermiso('recetas.dispensar');
  // Edición y baja del catálogo global: solo la vista SUPER_ADMIN sin hospital.
  const { vistaActiva } = useVista();
  const esSuperAdminGlobal =
    vistaActiva?.nombre === 'SUPER_ADMIN' && vistaActiva.idHospital === null;

  const { hospitales, isPending: isHospitalesLoading } = useHospitales();

  // ---- Catálogo ----
  const [busquedaLocal, setBusquedaLocal] = useState(qCatalogo);
  const busqueda = useBuscarFarmacos(qCatalogo, {
    permitirVacio: true,
    pagina: paginaCatalogo,
    porPagina: POR_PAGINA,
  });
  const [ficha, setFicha] = useState<FarmacoListado | null>(null);
  const detalle = useFarmacoDetalle(ficha?.id ?? null);
  // Alta y edición comparten el formulario; el `key` lo remonta al cambiar.
  const [form, setForm] = useState<
    { modo: 'alta' } | { modo: 'edicion'; farmaco: FarmacoListado } | null
  >(null);
  const crearFarmaco = useCrearFarmaco();
  const actualizarFarmaco = useActualizarFarmaco();
  const darDeBajaFarmaco = useDarDeBajaFarmaco();
  const crearPrincipioActivo = useCrearPrincipioActivo();
  const crearExcipiente = useCrearExcipiente();
  const [farmacoBaja, setFarmacoBaja] = useState<FarmacoListado | null>(null);
  const detalleEditar = useFarmacoDetalle(
    form?.modo === 'edicion' ? form.farmaco.id : null,
  );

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
  const [loteFormAbierto, setLoteFormAbierto] = useState(false);
  const [loteBaja, setLoteBaja] = useState<Lote | null>(null);
  const [loteDescartar, setLoteDescartar] = useState<Lote | null>(null);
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

  // Con un solo hospital no hay selector: se elige solo para que el Stock o la
  // Dispensación tengan ámbito y las tablas puedan consultar.
  useEffect(() => {
    const necesitaHospital = pestana === 'stock' || pestana === 'dispensar';
    if (!necesitaHospital || hospitalId || hospitales.length === 0) return;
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
  // Sin paciente elegido el `hospitalId` va vacío: así `useRecetas` no dispara
  // y no trae todas las recetas del hospital.
  const recetas = useRecetas({
    hospitalId: paciente ? hospitalId : '',
    pagina: 1,
    porPagina: 50,
    idPaciente: paciente?.idPersona,
    estado: 'disponible',
  });
  const stock = useStockLoteFarmaco(hospitalId, receta?.idFarmaco);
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
      // Se limpia la selección: las pendientes cambiaron y la receta pudo quedar
      // consumida, así que conviene elegir de nuevo sobre la lista refrescada.
      setReceta(null);
      setLote(null);
    } catch {
      // El error ya quedó en la mutación: se muestra en el panel y en el toast.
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
          {puedeVerDispensar ? (
            <Tabs.Tab id="dispensar">Dispensar</Tabs.Tab>
          ) : null}
        </Tabs.List>

        <Tabs.Panel id="catalogo" className="space-y-6">
          <div className="flex flex-wrap items-end gap-3">
            <SearchField
              value={busquedaLocal}
              onChange={setBusquedaLocal}
              onSearch={buscarCatalogo}
              placeholder="Buscar por nombre, presentación o laboratorio…"
              className="min-w-72"
            />
            {puedeGestionarFarmacos ? (
              <Button variant="primary" onPress={abrirFormFarmaco}>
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
            puedeAdministrar={esSuperAdminGlobal}
            onEditar={abrirEdicionFarmaco}
            onDarDeBaja={setFarmacoBaja}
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
                onBusqueda: setBusquedaCon,
                opciones: con.farmacos,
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
              puedeDarDeBaja={puedeDarDeBaja}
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
        </Tabs.Panel>

        {puedeVerDispensar ? (
          <Tabs.Panel id="dispensar" className="space-y-6">
            {!hospitalId ? (
              <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
                {isHospitalesLoading
                  ? 'Cargando hospitales...'
                  : 'Elegí un hospital para dispensar.'}
              </p>
            ) : (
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
                receta={receta}
                onSeleccionarReceta={seleccionarReceta}
                lotes={stock.lotes}
                cargandoLotes={receta !== null && stock.isPending}
                lote={lote}
                onSeleccionarLote={setLote}
                enviando={dispensar.isPending}
                errorMessage={mensajeDeError(dispensar.error)}
                onConfirmar={(cantidad) => void confirmarDispensacion(cantidad)}
              />
            )}
          </Tabs.Panel>
        ) : null}
      </Tabs>
    </section>
  );
}
