import { Button } from '@heroui/react';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { RecetaForm } from '@/components/recetas/RecetaForm';
import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';
import { useBuscarFarmacos } from '@/hooks/useFarmacos';
import { usePacientes } from '@/hooks/usePacientes';
import { useCrearReceta } from '@/hooks/useRecetas';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';

export default function EmitirReceta() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { vistaActiva } = useVista();

  const hospitalId =
    vistaActiva?.idHospital ?? searchParams.get('hospitalId') ?? '';
  const search = searchParams.get('search') ?? '';
  const [dni, setDni] = useState(search);
  const [busquedaFarmaco, setBusquedaFarmaco] = useState('');

  const pacienteBuscado = usePacientes(
    { search, pagina: 1, porPagina: 5 },
    { enabled: search.trim() !== '' },
  );
  const paciente =
    pacienteBuscado.data.filas.length > 0
      ? pacienteBuscado.data.filas[0]
      : null;

  const farmacos = useBuscarFarmacos(busquedaFarmaco);
  const crearReceta = useCrearReceta();

  function actualizarBusqueda(valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor.trim()) {
      next.set('search', valor.trim());
    } else {
      next.delete('search');
    }
    setSearchParams(next, { replace: true });
  }

  function handleSubmit(
    payload: Parameters<typeof crearReceta.mutateAsync>[0],
  ) {
    void crearReceta.mutateAsync(payload, {
      onSuccess: () => {
        navigate('/dashboard/recetas');
      },
    });
  }

  const idPersonaMedico = session?.persona?.id ?? null;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Emitir receta</h1>
          <p className="text-sm text-primary-dark/60">
            Buscá el paciente por DNI, elegí el fármaco y registrá la
            prescripción.
          </p>
        </div>
        <Button
          variant="ghost"
          onPress={() => navigate('/dashboard/recetas')}
          className="gap-1"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a recetas
        </Button>
      </header>

      <div className="space-y-4 rounded-lg border border-border bg-pure-white p-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Paciente (DNI, nombre o apellido)</span>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  actualizarBusqueda(dni);
                }
              }}
              placeholder="30123456"
              className="w-64 rounded-md border border-border px-3 py-2 text-sm"
            />
            <Button
              variant="secondary"
              onPress={() => actualizarBusqueda(dni)}
              isDisabled={pacienteBuscado.isPending}
            >
              Buscar paciente
            </Button>
          </div>
        </label>

        {search.trim() === '' ? (
          <p className="text-sm text-primary-dark/60">
            Ingresá un DNI o apellido para buscar al paciente.
          </p>
        ) : pacienteBuscado.isPending ? (
          <p className="text-sm text-primary-dark/60">Buscando paciente…</p>
        ) : paciente ? (
          <p className="text-sm">
            Paciente elegido:{' '}
            <span className="font-medium">
              {paciente.apellido}, {paciente.nombre}
            </span>{' '}
            (DNI {paciente.numeroDocumento})
          </p>
        ) : (
          <p className="text-sm text-red-600">
            No se encontró ningún paciente con esa búsqueda.
          </p>
        )}

        {!hospitalId ? (
          <p className="text-sm text-red-600">
            No hay un hospital activo en la vista para emitir la receta.
          </p>
        ) : null}
      </div>

      {paciente ? (
        <RecetaForm
          key={paciente.idPersona}
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) {
              setDni('');
              actualizarBusqueda('');
            }
          }}
          paciente={paciente}
          idPersonaMedico={idPersonaMedico}
          hospitalId={hospitalId}
          farmacos={farmacos.farmacos}
          busqueda={busquedaFarmaco}
          onBusqueda={setBusquedaFarmaco}
          isSubmitting={crearReceta.isPending}
          errorMessage={mensajeDeError(crearReceta.error)}
          errores={erroresPorCampo(crearReceta.error)}
          onSubmit={handleSubmit}
        />
      ) : null}
    </section>
  );
}
