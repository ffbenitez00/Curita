import { Button, Input } from '@heroui/react';
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { AuditoriaDetalleModal } from '@/components/auditoria/AuditoriaDetalleModal';
import { AuditoriaTable } from '@/components/auditoria/AuditoriaTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { useAuditoria } from '@/hooks/useAuditoria';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { aParametrosOrden } from '@/lib/tabla';
import type { EventoAuditoria } from '@/types/auditoria';

const POR_PAGINA = 20;
const COLUMNAS_ORDEN = [
  'fecha',
  'usuario',
  'hospital',
  'accion',
  'entidad',
  'descripcion',
] as const;

const MODULOS = [
  { value: '', label: 'Todos los módulos' },
  { value: 'usuarios', label: 'Usuarios' },
  { value: 'roles', label: 'Roles' },
  { value: 'permisos', label: 'Permisos' },
  { value: 'hospitales', label: 'Hospitales' },
  { value: 'pacientes', label: 'Pacientes' },
  { value: 'personas', label: 'Personas' },
  { value: 'profesionales', label: 'Profesionales' },
  { value: 'especialidades', label: 'Especialidades' },
  { value: 'turnos', label: 'Turnos' },
  { value: 'estudios', label: 'Estudios' },
  { value: 'condiciones', label: 'Condiciones' },
  { value: 'farmacos', label: 'Fármacos' },
  { value: 'lotes', label: 'Lotes' },
  { value: 'recetas', label: 'Recetas' },
  { value: 'historial', label: 'Historial' },
  { value: 'ia', label: 'Inteligencia artificial' },
];

const ACCIONES = [
  { value: '', label: 'Todas las acciones' },
  { value: 'crear', label: 'Crear' },
  { value: 'actualizar', label: 'Actualizar' },
  { value: 'eliminar', label: 'Eliminar' },
  { value: 'dar_de_baja', label: 'Dar de baja' },
  { value: 'cambiar_estado', label: 'Cambiar estado' },
  { value: 'descargar_adjunto', label: 'Descargar adjunto' },
  { value: 'agregar_contraindicacion', label: 'Agregar contraindicación' },
  { value: 'quitar_contraindicacion', label: 'Quitar contraindicación' },
  {
    value: 'agregar_contraindicacion_farmaco',
    label: 'Agregar contraindicación de fármaco',
  },
  {
    value: 'quitar_contraindicacion_farmaco',
    label: 'Quitar contraindicación de fármaco',
  },
  { value: 'consultar', label: 'Consultar con IA' },
  { value: 'generar', label: 'Generar con IA' },
];

export default function Auditoria() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const q = searchParams.get('q') ?? '';
  const modulo = searchParams.get('modulo') ?? '';
  const accion = searchParams.get('accion') ?? '';
  const desde = searchParams.get('desde') ?? '';
  const hasta = searchParams.get('hasta') ?? '';
  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  const [busqueda, setBusqueda] = useState(q);
  const [evento, setEvento] = useState<EventoAuditoria | null>(null);

  const { data, isPending, isError, refetch } = useAuditoria(
    {
      q: q || undefined,
      modulo: modulo || undefined,
      accion: accion || undefined,
      fechaDesde: desde ? `${desde}T00:00:00` : undefined,
      fechaHasta: hasta ? `${hasta}T23:59:59.999` : undefined,
      orden,
      direccion,
      pagina: pagina || 1,
      porPagina: POR_PAGINA,
    },
    { enabled: true },
  );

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
    next.delete('modulo');
    next.delete('accion');
    next.delete('desde');
    next.delete('hasta');
    next.delete('orden');
    next.delete('direccion');
    next.delete('pagina');
    setSearchParams(next, { replace: true });
    setBusqueda('');
  }

  const hayFiltros = Boolean(q || modulo || accion || desde || hasta);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Auditoría</h1>
        <p className="text-sm text-primary-dark/60">
          Bitácora inmutable de las operaciones del sistema. Los datos sensibles
          se guardan redactados y el alcance se limita al hospital de la vista
          activa.
        </p>
      </header>

      <div className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <SearchField
            value={busqueda}
            onChange={setBusqueda}
            onSearch={(valor) => setParam('q', valor)}
            placeholder="Buscar por descripción, entidad o módulo..."
            isLoading={isPending}
            className="max-w-md min-w-64 flex-1"
          />
          <Select
            name="modulo"
            label="Módulo"
            value={modulo}
            onChange={(valor) => setParam('modulo', valor)}
            options={MODULOS}
            className="w-56"
          />
          <Select
            name="accion"
            label="Acción"
            value={accion}
            onChange={(valor) => setParam('accion', valor)}
            options={ACCIONES}
            className="w-56"
          />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium">
            <span className="mb-1 block">Desde</span>
            <Input
              type="date"
              value={desde}
              onChange={(evento) => setParam('desde', evento.target.value)}
              aria-label="Fecha desde"
            />
          </label>
          <label className="text-sm font-medium">
            <span className="mb-1 block">Hasta</span>
            <Input
              type="date"
              value={hasta}
              onChange={(evento) => setParam('hasta', evento.target.value)}
              aria-label="Fecha hasta"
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

      <AuditoriaTable
        eventos={data.filas}
        isLoading={isPending}
        isError={isError}
        onRetry={() => void refetch()}
        onVer={setEvento}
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
            `Página ${paginaActual} de ${totalPaginas} · ${data.total} eventos`
          }
        />
      ) : null}

      <AuditoriaDetalleModal
        evento={evento}
        isOpen={evento !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setEvento(null);
        }}
      />
    </div>
  );
}
