import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

import { ProfesionalEspecialidadesModal } from '@/components/profesionales/ProfesionalEspecialidadesModal';
import { ProfesionalesTable } from '@/components/profesionales/ProfesionalesTable';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { UsuarioFormModal } from '@/components/usuarios/UsuarioFormModal';
import type { PayloadUsuarioForm } from '@/components/usuarios/UsuarioFormModal';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import {
  useAltaProfesional,
  useAsignarEspecialidad,
  useEspecialidades,
  useProfesionales,
} from '@/hooks/useProfesionales';
import { useHospitales } from '@/hooks/useUsuarios';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import type { Profesional } from '@/types/profesional';

const POR_PAGINA = 20;

export default function Profesionales() {
  const [searchParams, setSearchParams] = useSearchParams();
  const hospitalId = searchParams.get('hospitalId') ?? '';
  const idEspecialidad = searchParams.get('especialidad') ?? '';
  const pagina = Number(searchParams.get('pagina') ?? '1');

  const [formAbierto, setFormAbierto] = useState(false);
  const [especialidadesProfesional, setEspecialidadesProfesional] =
    useState<Profesional | null>(null);

  const tienePermiso = useTienePermiso();
  const puedeGestionar = tienePermiso('profesionales.gestionar');
  const puedeCrearUsuario = tienePermiso('usuarios.crear');

  const { hospitales, isPending: isHospitalesLoading } = useHospitales();

  const { data, isPending, isError, refetch } = useProfesionales({
    idEspecialidad: idEspecialidad || undefined,
    pagina: pagina || 1,
    porPagina: POR_PAGINA,
  });

  const { especialidades } = useEspecialidades();

  const alta = useAltaProfesional();
  const asignar = useAsignarEspecialidad();
  const erroresForm = erroresPorCampo(alta.error);

  // Sin hospital no hay alta posible (los roles del profesional son por
  // hospital). Con un solo hospital se elige solo, como en Usuarios.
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

  function cerrarForm() {
    setFormAbierto(false);
    alta.reset();
  }

  async function enviarForm(payload: PayloadUsuarioForm) {
    if (payload.modo !== 'alta') return;
    try {
      await alta.mutateAsync({ hospitalId, payload: payload.data });
      cerrarForm();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el form y en el toast.
    }
  }

  function cerrarEspecialidades() {
    setEspecialidadesProfesional(null);
    asignar.reset();
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Profesionales</h1>
          <p className="text-sm text-primary-dark/60">
            Nómina global del personal de salud, con filtro por especialidad.
          </p>
        </div>

        <div className="flex items-end gap-3">
          <HospitalScopeSelect
            hospitales={hospitales}
            value={hospitalId}
            onChange={(id) => setParam('hospitalId', id)}
            isLoading={isHospitalesLoading}
            className="w-64"
          />
          {puedeCrearUsuario ? (
            <Button
              variant="primary"
              isDisabled={!hospitalId}
              onPress={() => setFormAbierto(true)}
            >
              <Plus className="size-4" aria-hidden="true" />
              Alta profesional
            </Button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <Select
          name="especialidad"
          label="Especialidad"
          value={idEspecialidad}
          onChange={(valor) => setParam('especialidad', valor)}
          placeholder="Todas las especialidades"
          options={[
            { value: '', label: 'Todas' },
            ...especialidades.map((especialidad) => ({
              value: especialidad.id,
              label: especialidad.nombre,
            })),
          ]}
          className="min-w-56"
        />
      </div>

      <ProfesionalesTable
        profesionales={data.filas}
        especialidades={especialidades}
        isLoading={isPending}
        isError={isError}
        onRetry={() => void refetch()}
        puedeGestionar={puedeGestionar}
        onGestionarEspecialidades={setEspecialidadesProfesional}
      />

      {data.totalPaginas > 1 ? (
        <Pagination
          pagina={data.pagina}
          totalPaginas={data.totalPaginas}
          isLoading={isPending}
          onPageChange={(valor) => setParam('pagina', String(valor), false)}
          renderInfo={(pagina, totalPaginas) =>
            `Página ${pagina} de ${totalPaginas} · ${data.total} profesionales`
          }
        />
      ) : null}

      <UsuarioFormModal
        isOpen={formAbierto}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarForm();
        }}
        modo="alta"
        isSubmitting={alta.isPending}
        errores={erroresForm}
        onSubmit={(payload) => void enviarForm(payload)}
      />

      <ProfesionalEspecialidadesModal
        profesional={especialidadesProfesional}
        isOpen={especialidadesProfesional !== null}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarEspecialidades();
        }}
        especialidades={especialidades}
        isSubmitting={asignar.isPending}
        errorMessage={mensajeDeError(asignar.error)}
        onAsignar={(valor) => {
          if (!especialidadesProfesional) return;
          asignar.mutate(
            {
              idPersona: especialidadesProfesional.idPersona,
              idEspecialidad: valor,
            },
            { onSuccess: cerrarEspecialidades },
          );
        }}
      />
    </section>
  );
}
