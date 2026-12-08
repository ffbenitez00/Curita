import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { SeleccionHospital } from '@/components/hospitales/SeleccionHospital';
import { RecetaForm } from '@/components/recetas/RecetaForm';
import { RecetasTable } from '@/components/recetas/RecetasTable';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { useBuscarFarmacos } from '@/hooks/useFarmacos';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import {
  useActualizarReceta,
  useAlertasReceta,
  useDarDeBajaReceta,
  useRecetas,
} from '@/hooks/useRecetas';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import { aParametrosOrden } from '@/lib/tabla';
import type {
  ActualizarRecetaRequest,
  EstadoReceta,
  RecetaListado,
} from '@/types/receta';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN = [
  'apellido',
  'nombre',
  'farmaco',
  'pendientes',
  'fecha',
  'estado',
] as const;

export default function Recetas() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const q = searchParams.get('q') ?? '';
  const estado = (searchParams.get('estado') ?? '') as EstadoReceta | '';
  const [busquedaLocal, setBusquedaLocal] = useState(q);
  const navigate = useNavigate();
  const { sortDescriptor } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  const tienePermiso = useTienePermiso();
  const {
    hospitalId,
    hospitales,
    isPending: isHospitalesLoading,
    setHospitalId,
    requiereSeleccion,
    esGlobal,
    puedeCambiarPorContexto,
  } = useHospitalScope();

  const puedeVerRecetas = tienePermiso('recetas.ver');
  const recetas = useRecetas({
    ...(puedeVerRecetas ? {} : { hospitalId: '' }),
    hospitalId: puedeVerRecetas ? hospitalId : '',
    q: q || undefined,
    estado: estado || undefined,
    orden,
    direccion,
    pagina: pagina || 1,
    porPagina: POR_PAGINA,
    paginarPorPaciente: true,
  });

  const [recetaEditando, setRecetaEditando] = useState<RecetaListado | null>(
    null,
  );
  const [recetaBaja, setRecetaBaja] = useState<RecetaListado | null>(null);
  const [busquedaFarmaco, setBusquedaFarmaco] = useState('');
  const [paginaFarmaco, setPaginaFarmaco] = useState(1);
  const [farmacoAlerta, setFarmacoAlerta] = useState('');

  const farmacos = useBuscarFarmacos(busquedaFarmaco, {
    permitirVacio: true,
    pagina: paginaFarmaco,
    porPagina: 5,
  });
  const actualizar = useActualizarReceta();
  const darDeBaja = useDarDeBajaReceta();
  const alertas = useAlertasReceta({
    hospitalId,
    idPaciente: recetaEditando?.idPaciente ?? '',
    idFarmaco: farmacoAlerta || recetaEditando?.idFarmaco || '',
  });

  function setParam(nombre: string, valor: string, reiniciarPagina = true) {
    const next = new URLSearchParams(searchParams);
    if (valor) {
      next.set(nombre, valor);
    } else {
      next.delete(nombre);
    }
    if (reiniciarPagina) next.delete('pagina');
    setSearchParams(next, { replace: true });
  }

  function setPagina(valor: string) {
    setParam('pagina', valor && valor !== '1' ? valor : '', false);
  }

  function abrirEdicion(receta: RecetaListado) {
    actualizar.reset();
    setBusquedaFarmaco('');
    setFarmacoAlerta('');
    setRecetaEditando(receta);
  }

  function cerrarEdicion() {
    if (actualizar.isPending) return;
    setRecetaEditando(null);
    setBusquedaFarmaco('');
    setFarmacoAlerta('');
  }

  async function guardarEdicion(payload: ActualizarRecetaRequest) {
    if (!recetaEditando) return;
    try {
      await actualizar.mutateAsync({ id: recetaEditando.id, payload });
      cerrarEdicion();
    } catch {
      // El formulario muestra el error.
    }
  }

  async function confirmarBaja() {
    if (!recetaBaja) return;
    try {
      await darDeBaja.mutateAsync({ id: recetaBaja.id, hospitalId });
      setRecetaBaja(null);
    } catch {
      // El modal queda abierto; el toast informa.
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Recetas</h1>
        <p className="text-sm text-primary-dark/60">
          Prescripciones emitidas por hospital y su estado de dispensación.
        </p>
      </header>

      {!puedeVerRecetas ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
          Tu rol actual no tiene permiso para ver recetas.
        </p>
      ) : requiereSeleccion ? (
        <SeleccionHospital
          hospitales={hospitales}
          isLoading={isHospitalesLoading}
          onSelect={(id) => setHospitalId(id)}
          titulo="Elegí un hospital para ver recetas"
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
                value={busquedaLocal}
                onChange={setBusquedaLocal}
                onSearch={(v) => setParam('q', v.trim())}
                placeholder="Buscar por paciente, DNI o fármaco…"
                className="min-w-72"
              />
              <Select
                name="estado"
                label="Estado"
                value={estado}
                onChange={(v) => setParam('estado', v)}
                options={[
                  { value: '', label: 'Todos' },
                  { value: 'disponible', label: 'Disponible' },
                  { value: 'consumida', label: 'Consumida' },
                  { value: 'vencida', label: 'Vencida' },
                ]}
                className="w-44"
              />
            </div>
            <HospitalScopeSelect
              hospitales={hospitales}
              value={hospitalId}
              onChange={(id) => setHospitalId(id)}
              isLoading={isHospitalesLoading}
              esGlobal={esGlobal}
              puedeCambiarPorContexto={puedeCambiarPorContexto}
              className="w-full sm:w-[22rem] lg:w-[28rem]"
            />
          </div>

          <RecetasTable
            recetas={recetas.data.filas}
            isLoading={recetas.isPending}
            isError={recetas.isError}
            onRetry={() => void recetas.refetch()}
            onImprimir={(receta) =>
              navigate(`/dashboard/recetas/${receta.id}?origen=recetas`)
            }
            onEditar={abrirEdicion}
            onDarDeBaja={(receta) => {
              darDeBaja.reset();
              setRecetaBaja(receta);
            }}
          />

          {recetas.data.totalPaginas > 1 ? (
            <Pagination
              pagina={recetas.data.pagina}
              totalPaginas={recetas.data.totalPaginas}
              isLoading={recetas.isPending}
              onPageChange={(valor) => setPagina(String(valor))}
              renderInfo={(recetaPagina, totalPaginas) =>
                recetas.data.totalPacientes !== undefined
                  ? `Página ${recetaPagina} de ${totalPaginas} · ${recetas.data.totalPacientes} pacientes`
                  : `Página ${recetaPagina} de ${totalPaginas} · ${recetas.data.total} recetas`
              }
            />
          ) : null}
        </>
      )}

      {recetaEditando ? (
        <RecetaForm
          key={recetaEditando.id}
          isOpen
          modo="editar"
          receta={recetaEditando}
          onOpenChange={(abierto) => {
            if (!abierto) cerrarEdicion();
          }}
          paciente={{
            idPersona: recetaEditando.idPaciente,
            nombre: recetaEditando.pacienteNombre,
            apellido: recetaEditando.pacienteApellido,
          }}
          idPersonaMedico={recetaEditando.idPersona}
          hospitalId={hospitalId}
          farmacos={farmacos.farmacos}
          busqueda={busquedaFarmaco}
          onBusqueda={(v) => {
            setBusquedaFarmaco(v);
            setPaginaFarmaco(1);
          }}
          paginaFarmacos={paginaFarmaco}
          totalPaginasFarmacos={farmacos.totalPaginas}
          onPaginaFarmacos={setPaginaFarmaco}
          isLoadingFarmacos={farmacos.isPending}
          isSubmitting={actualizar.isPending}
          errorMessage={mensajeDeError(actualizar.error)}
          errores={erroresPorCampo(actualizar.error)}
          alertas={alertas.alertas}
          isLoadingAlertas={alertas.isPending}
          isErrorAlertas={alertas.isError}
          onFarmacoChange={setFarmacoAlerta}
          onSubmit={() => {}}
          onSubmitEdicion={(payload) => void guardarEdicion(payload)}
        />
      ) : null}

      <Modal
        isOpen={Boolean(recetaBaja)}
        onOpenChange={(abierto) => {
          if (!abierto && !darDeBaja.isPending) setRecetaBaja(null);
        }}
        title="Dar de baja receta"
        description="La receta dejará de estar disponible para dispensación."
        confirmLabel="Dar de baja"
        confirmVariant="danger-soft"
        onConfirm={() => void confirmarBaja()}
        isLoading={darDeBaja.isPending}
        isError={Boolean(darDeBaja.error)}
        errorMessage={mensajeDeError(darDeBaja.error)}
      >
        {recetaBaja ? (
          <p className="text-sm">
            Vas a dar de baja la receta de{' '}
            <span className="font-medium">{recetaBaja.farmacoNombre}</span> para{' '}
            <span className="font-medium">
              {recetaBaja.pacienteApellido}, {recetaBaja.pacienteNombre}
            </span>
            .
          </p>
        ) : null}
      </Modal>
    </section>
  );
}
