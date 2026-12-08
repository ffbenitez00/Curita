import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { PacienteEditarModal } from '@/components/pacientes/PacienteEditarModal';
import { PacienteFichaModal } from '@/components/pacientes/PacienteFichaModal';
import { PacienteFormModal } from '@/components/pacientes/PacienteFormModal';
import { PacientesTable } from '@/components/pacientes/PacientesTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { useAbrirFormularioIA } from '@/context/ia-formularios';
import { useVista } from '@/context/VistaContextValue';
import {
  useActualizarPaciente,
  usePacientes,
  usePacientesMutations,
} from '@/hooks/usePacientes';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';
import { aParametrosOrden } from '@/lib/tabla';
import type {
  ActualizarPacienteRequest,
  CrearPacienteRequest,
  Paciente,
} from '@/types/paciente';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN = [
  'apellido',
  'nombre',
  'documento',
  'obraSocial',
  'contacto',
] as const;

export default function Pacientes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const q = searchParams.get('q') ?? '';
  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  const [busqueda, setBusqueda] = useState(q);
  const [formAbierto, setFormAbierto] = useState(false);
  const [ficha, setFicha] = useState<Paciente | null>(null);
  const [editando, setEditando] = useState<Paciente | null>(null);

  const tienePermiso = useTienePermiso();
  const { vistaActiva } = useVista();
  const puedeGestionar = tienePermiso('pacientes.gestionar');
  // Una carga guiada abre el alta desde el chat; el permiso ya fue validado
  // por el servidor antes de sugerir el formulario.
  useAbrirFormularioIA('paciente', () => {
    if (puedeGestionar) setFormAbierto(true);
  });
  // Accesos cruzados: la recepcion exige `turnos.recepcionar` y la pantalla
  // de estudios exige `estudios.verificar` (es la que permite verificar).
  const puedeVerRecepcion = tienePermiso('turnos.recepcionar');
  const puedeVerEstudios = tienePermiso('estudios.verificar');
  // El historial de staff solo lo abren los administradores: para los roles
  // asistenciales el servidor exige que el paciente esté recepcionado en el
  // hospital activo, así que ofrecerlo desde el listado siempre falla.
  const esAdmin =
    vistaActiva?.nombre === 'HOSPITAL_ADMIN' ||
    vistaActiva?.nombre === 'SUPER_ADMIN';
  const puedeVerHistorial = tienePermiso('historial.ver') && esAdmin;

  const puedeVerPacientes = tienePermiso('pacientes.ver');
  const { data, isPending, isError, refetch } = usePacientes(
    {
      search: q || undefined,
      orden,
      direccion,
      pagina: pagina || 1,
      porPagina: POR_PAGINA,
    },
    { enabled: puedeVerPacientes },
  );

  const mutaciones = usePacientesMutations();
  const editar = useActualizarPaciente();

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

  function cerrarEdicion() {
    setEditando(null);
    editar.reset();
  }

  function abrirEdicion(paciente: Paciente) {
    setFicha(null);
    setEditando(paciente);
    editar.reset();
  }

  function guardarEdicion(payload: ActualizarPacienteRequest) {
    if (!editando) return;
    editar.mutate(
      { idPersona: editando.idPersona, payload },
      { onSuccess: cerrarEdicion },
    );
  }

  function abrirRecepcion(paciente: Paciente) {
    setFicha(null);
    navigate(
      `/dashboard/recepcion?dni=${encodeURIComponent(
        String(paciente.numeroDocumento),
      )}`,
    );
  }

  function abrirEstudios(paciente: Paciente) {
    setFicha(null);
    navigate(
      `/dashboard/estudios?q=${encodeURIComponent(
        String(paciente.numeroDocumento),
      )}`,
    );
  }

  function abrirHistorial(paciente: Paciente) {
    setFicha(null);
    navigate(`/dashboard/pacientes/${paciente.idPersona}/historial`);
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
        onEditar={puedeGestionar ? abrirEdicion : undefined}
        onVerTurnos={puedeVerRecepcion ? abrirRecepcion : undefined}
        onVerEstudios={puedeVerEstudios ? abrirEstudios : undefined}
        onVerHistorial={puedeVerHistorial ? abrirHistorial : undefined}
        sortDescriptor={sortDescriptor}
        onSortChange={onSortChange}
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

      {formAbierto ? (
        <PacienteFormModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarForm();
          }}
          isSubmitting={mutaciones.crear.isPending}
          errorMessage={mensajeDeError(mutaciones.crear.error)}
          onSubmit={guardar}
        />
      ) : null}

      <PacienteFichaModal
        paciente={ficha}
        isOpen={ficha !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setFicha(null);
        }}
      />

      {editando ? (
        <PacienteEditarModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarEdicion();
          }}
          paciente={editando}
          isSubmitting={editar.isPending}
          errorMessage={mensajeDeError(editar.error)}
          onSubmit={guardarEdicion}
        />
      ) : null}
    </div>
  );
}
