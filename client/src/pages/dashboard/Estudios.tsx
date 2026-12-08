import { Button, Input } from '@heroui/react';
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { EstudiosTable } from '@/components/estudios/EstudiosTable';
import { VerificarEstudioModal } from '@/components/estudios/VerificarEstudioModal';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import {
  useCatalogoCondicionesEstudios,
  useCondicionesPaciente,
  useDescargarAdjunto,
  useEstudioDetalle,
  useEstudios,
  useRegistrarEstadoEstudio,
} from '@/hooks/useEstudios';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';
import { aParametrosOrden } from '@/lib/tabla';
import type { EstadoEstudio, EstudioListado } from '@/types/estudio';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN = [
  'apellido',
  'nombre',
  'estudio',
  'fecha',
  'estado',
  'adjunto',
] as const;
const ESTADOS: EstadoEstudio[] = [
  'pendiente',
  'en_revision',
  'aceptado',
  'rechazado',
];

const OPCIONES_ESTADO: { value: string; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'pendiente', label: 'Pendientes' },
  { value: 'en_revision', label: 'En revisión' },
  { value: 'aceptado', label: 'Aceptados' },
  { value: 'rechazado', label: 'Rechazados' },
];

function estadoDe(valor: string | null): EstadoEstudio | undefined {
  return ESTADOS.includes(valor as EstadoEstudio)
    ? (valor as EstadoEstudio)
    : undefined;
}

export default function Estudios() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const estado = estadoDe(searchParams.get('estado'));
  const q = searchParams.get('q') ?? '';
  const idCondicion = searchParams.get('condicion') ?? '';
  const fechaDesde = searchParams.get('desde') ?? '';
  const fechaHasta = searchParams.get('hasta') ?? '';
  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  const [busqueda, setBusqueda] = useState(q);
  const [estudioVerificando, setEstudioVerificando] =
    useState<EstudioListado | null>(null);

  const tienePermiso = useTienePermiso();
  const puedeVerEstudios = tienePermiso('estudios.ver');
  const puedeVerificar = tienePermiso('estudios.verificar');

  const { data, isPending, isError, refetch } = useEstudios(
    {
      estado,
      q: q || undefined,
      idCondicion: idCondicion || undefined,
      fechaDesde: fechaDesde || undefined,
      fechaHasta: fechaHasta || undefined,
      orden,
      direccion,
      pagina: pagina || 1,
      porPagina: POR_PAGINA,
    },
    { enabled: puedeVerEstudios },
  );

  const catalogo = useCatalogoCondicionesEstudios({
    enabled: puedeVerEstudios,
  });
  const detalle = useEstudioDetalle(estudioVerificando?.id ?? null);
  const mutacion = useRegistrarEstadoEstudio();
  const descarga = useDescargarAdjunto();
  const { condiciones, isPending: cargandoCondiciones } =
    useCondicionesPaciente(estudioVerificando?.idPaciente ?? null);

  const opcionesCondicion = [
    { value: '', label: 'Todas las condiciones' },
    ...catalogo.condiciones.map((condicion) => ({
      value: condicion.id,
      label: condicion.nombre,
    })),
  ];

  // El listado vive en la URL para que sea compartible.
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

  function limpiarFiltros() {
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    next.delete('condicion');
    next.delete('desde');
    next.delete('hasta');
    next.delete('estado');
    next.delete('pagina');
    setSearchParams(next, { replace: true });
    setBusqueda('');
  }

  function abrir(estudio: EstudioListado) {
    mutacion.reset();
    descarga.reset();
    setEstudioVerificando(estudio);
  }

  function cerrar() {
    setEstudioVerificando(null);
    mutacion.reset();
    descarga.reset();
  }

  function registrar(nuevoEstado: EstadoEstudio, observacion?: string | null) {
    if (!estudioVerificando) return;

    mutacion.mutate(
      {
        idEstudio: estudioVerificando.id,
        estado: nuevoEstado,
        observacion,
      },
      { onSuccess: cerrar },
    );
  }

  const hayFiltros = Boolean(
    q || idCondicion || fechaDesde || fechaHasta || estado,
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Estudios</h1>
        <p className="text-sm text-primary-dark/60">
          Buscá estudios de cualquier hospital, revisá sus archivos y aprobá o
          rechazá la documentación. Al aprobarlos, sus condiciones quedan
          registradas en el paciente.
        </p>
      </header>

      {!puedeVerEstudios ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
          Tu rol actual no tiene permiso para ver estudios.
        </p>
      ) : (
        <>
          <div className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
            <div className="flex flex-wrap items-end gap-3">
              <SearchField
                value={busqueda}
                onChange={setBusqueda}
                onSearch={(valor) => setParam('q', valor)}
                placeholder="Buscar por apellido, nombre o DNI..."
                isLoading={isPending}
                className="max-w-md min-w-64 flex-1"
              />
              <Select
                name="estado"
                label="Estado"
                value={estado ?? ''}
                onChange={(valor) => setParam('estado', valor)}
                options={OPCIONES_ESTADO}
                className="w-52"
              />
              <Select
                name="condicion"
                label="Condición"
                value={idCondicion}
                onChange={(valor) => setParam('condicion', valor)}
                options={opcionesCondicion}
                isDisabled={catalogo.isPending}
                className="w-64"
              />
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm font-medium">
                <span className="mb-1 block">Estudio desde</span>
                <Input
                  type="date"
                  value={fechaDesde}
                  onChange={(evento) => setParam('desde', evento.target.value)}
                  aria-label="Fecha del estudio desde"
                />
              </label>
              <label className="text-sm font-medium">
                <span className="mb-1 block">Estudio hasta</span>
                <Input
                  type="date"
                  value={fechaHasta}
                  onChange={(evento) => setParam('hasta', evento.target.value)}
                  aria-label="Fecha del estudio hasta"
                />
              </label>
              {hayFiltros ? (
                <Button variant="ghost" onPress={limpiarFiltros}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Limpiar filtros
                </Button>
              ) : null}
            </div>
          </div>

          <EstudiosTable
            estudios={data.filas}
            isLoading={isPending}
            isError={isError}
            onRetry={() => void refetch()}
            onVerificar={abrir}
            sortDescriptor={sortDescriptor}
            onSortChange={onSortChange}
          />

          {data.totalPaginas > 1 ? (
            <Pagination
              pagina={data.pagina}
              totalPaginas={data.totalPaginas}
              isLoading={isPending}
              onPageChange={(valor) => setParam('pagina', String(valor), false)}
              renderInfo={(paginaActual, totalPaginas) =>
                `Página ${paginaActual} de ${totalPaginas} · ${data.total} estudios`
              }
            />
          ) : null}

          {estudioVerificando ? (
            <VerificarEstudioModal
              estudio={estudioVerificando}
              detalle={detalle.detalle}
              isLoadingDetalle={detalle.isPending}
              isErrorDetalle={detalle.isError}
              onRetryDetalle={() => void detalle.refetch()}
              isOpen
              onOpenChange={(abierto) => {
                if (!abierto) cerrar();
              }}
              puedeVerificar={puedeVerificar}
              condiciones={condiciones}
              isLoadingCondiciones={cargandoCondiciones}
              isSubmitting={mutacion.isPending}
              errorMessage={mensajeDeError(mutacion.error)}
              onDescargar={(adjunto) =>
                descarga.mutate({
                  idEstudio: estudioVerificando.id,
                  adjunto,
                })
              }
              descargandoId={
                descarga.isPending
                  ? (descarga.variables?.adjunto.id ?? null)
                  : null
              }
              onRegistrarEstado={registrar}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
