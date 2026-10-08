import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { PacienteFichaModal } from '@/components/pacientes/PacienteFichaModal';
import { PacienteFormModal } from '@/components/pacientes/PacienteFormModal';
import { PacientesTable } from '@/components/pacientes/PacientesTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { usePacientes, usePacientesMutations } from '@/hooks/usePacientes';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';
import type { CrearPacienteRequest, Paciente } from '@/types/paciente';

const POR_PAGINA = 20;

export default function Pacientes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const q = searchParams.get('q') ?? '';

  const [busqueda, setBusqueda] = useState(q);
  const [formAbierto, setFormAbierto] = useState(false);
  const [ficha, setFicha] = useState<Paciente | null>(null);

  const tienePermiso = useTienePermiso();
  const puedeGestionar = tienePermiso('pacientes.gestionar');

  const { data, isPending, isError, refetch } = usePacientes({
    search: q || undefined,
    pagina: pagina || 1,
    porPagina: POR_PAGINA,
  });

  const mutaciones = usePacientesMutations();

  // El listado vive en la URL para que sea compartible (patrón de Usuarios).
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

  function cerrarForm() {
    setFormAbierto(false);
    mutaciones.crear.reset();
  }

  function guardar(payload: CrearPacienteRequest) {
    mutaciones.crear.mutate(payload, {
      // El modal se cierra recien cuando el server acepto.
      onSuccess: cerrarForm,
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Pacientes</h1>
          <p className="text-sm text-primary-dark/60">
            Consulta global de pacientes de todos los hospitales.
          </p>
        </div>
        {puedeGestionar ? (
          <Button variant="primary" onPress={() => setFormAbierto(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Nuevo paciente
          </Button>
        ) : null}
      </header>

      <SearchField
        value={busqueda}
        onChange={setBusqueda}
        onSearch={(valor) => setParam('q', valor)}
        placeholder="Buscar por apellido, nombre o documento..."
        isLoading={isPending}
        className="max-w-md min-w-64"
      />

      <PacientesTable
        pacientes={data.filas}
        isLoading={isPending}
        isError={isError}
        onRetry={() => void refetch()}
        onVerFicha={setFicha}
      />

      {data.totalPaginas > 1 ? (
        <Pagination
          pagina={data.pagina}
          totalPaginas={data.totalPaginas}
          isLoading={isPending}
          onPageChange={(valor) => setParam('pagina', String(valor), false)}
          renderInfo={(pagina, totalPaginas) =>
            `Página ${pagina} de ${totalPaginas} · ${data.total} pacientes`
          }
        />
      ) : null}

      <PacienteFormModal
        isOpen={formAbierto}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarForm();
        }}
        isSubmitting={mutaciones.crear.isPending}
        errorMessage={mensajeDeError(mutaciones.crear.error)}
        onSubmit={guardar}
      />

      <PacienteFichaModal
        paciente={ficha}
        isOpen={ficha !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setFicha(null);
        }}
      />
    </div>
  );
}
