import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { RecetasTable } from '@/components/recetas/RecetasTable';
import { Pagination } from '@/components/ui/Pagination';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { useRecetas } from '@/hooks/useRecetas';
import { useHospitales } from '@/hooks/useUsuarios';

const POR_PAGINA = 20;

export default function Recetas() {
  const [searchParams, setSearchParams] = useSearchParams();
  const hospitalId = searchParams.get('hospitalId') ?? '';
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const navigate = useNavigate();

  const { hospitales, isPending: isHospitalesLoading } = useHospitales();

  const recetas = useRecetas({
    hospitalId,
    pagina: pagina || 1,
    porPagina: POR_PAGINA,
  });

  // Con un solo hospital no hay selector: se elige solo para que el listado
  // tenga ámbito y la tabla pueda consultar.
  useEffect(() => {
    if (hospitalId || hospitales.length === 0) return;
    const next = new URLSearchParams(searchParams);
    next.set('hospitalId', hospitales[0].id);
    setSearchParams(next, { replace: true });
  }, [hospitalId, hospitales, searchParams, setSearchParams]);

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
        <h1 className="text-2xl font-semibold">Recetas</h1>
        <p className="text-sm text-primary-dark/60">
          Prescripciones emitidas por hospital y su estado de dispensación.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <HospitalScopeSelect
          hospitales={hospitales}
          value={hospitalId}
          onChange={(id) => setParam('hospitalId', id)}
          isLoading={isHospitalesLoading}
          className="w-64"
        />
      </div>

      {!hospitalId ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
          {isHospitalesLoading
            ? 'Cargando hospitales...'
            : 'Elegí un hospital para ver sus recetas.'}
        </p>
      ) : (
        <RecetasTable
          recetas={recetas.data.filas}
          isLoading={recetas.isPending}
          isError={recetas.isError}
          onRetry={() => void recetas.refetch()}
          onImprimir={(receta) => navigate(`/dashboard/recetas/${receta.id}`)}
        />
      )}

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
