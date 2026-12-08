import { useNavigate, useSearchParams } from 'react-router';

import { RecetasTable } from '@/components/recetas/RecetasTable';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useMisRecetas } from '@/hooks/useRecetas';
import { aParametrosOrden } from '@/lib/tabla';
import { ETIQUETAS_ESTADO_RECETA, type EstadoReceta } from '@/types/receta';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN = ['farmaco', 'pendientes', 'fecha', 'estado'] as const;

const ESTADOS: EstadoReceta[] = ['disponible', 'consumida', 'vencida'];

const OPCIONES_ESTADO = [
  { value: '', label: 'Todos los estados' },
  ...ESTADOS.map((estado) => ({
    value: estado,
    label: ETIQUETAS_ESTADO_RECETA[estado],
  })),
];

function estadoDe(valor: string | null): EstadoReceta | undefined {
  return ESTADOS.includes(valor as EstadoReceta)
    ? (valor as EstadoReceta)
    : undefined;
}

/**
 * Portal del paciente: todas las recetas que le emitieron, en cualquier
 * hospital. Usa `GET /recetas/mias`, que toma el paciente del actor.
 */
export default function MisRecetas() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const estado = estadoDe(searchParams.get('estado'));
  const navigate = useNavigate();
  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  const recetas = useMisRecetas({
    estado,
    orden,
    direccion,
    pagina: pagina || 1,
    porPagina: POR_PAGINA,
  });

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

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Mis recetas</h1>
        <p className="text-sm text-primary-dark/60">
          Recetas que te emitieron en cualquier hospital, con su estado de
          dispensación y el último cambio registrado.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <Select
          name="estado"
          label="Estado"
          value={estado ?? ''}
          onChange={(valor) => setParam('estado', valor)}
          options={OPCIONES_ESTADO}
          className="w-52"
        />
      </div>

      <RecetasTable
        modo="paciente"
        recetas={recetas.data.filas}
        isLoading={recetas.isPending}
        isError={recetas.isError}
        onRetry={() => void recetas.refetch()}
        onImprimir={(receta) =>
          navigate(`/dashboard/recetas/${receta.id}?origen=mis-recetas`)
        }
        sortDescriptor={sortDescriptor}
        onSortChange={onSortChange}
      />

      {recetas.data.totalPaginas > 1 ? (
        <Pagination
          pagina={recetas.data.pagina}
          totalPaginas={recetas.data.totalPaginas}
          isLoading={recetas.isPending}
          onPageChange={(valor) => setParam('pagina', String(valor), false)}
          renderInfo={(recetaPagina, totalPaginas) =>
            `Página ${recetaPagina} de ${totalPaginas} · ${recetas.data.total} recetas`
          }
        />
      ) : null}
    </section>
  );
}
