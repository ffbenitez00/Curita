import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { HospitalFormModal } from '@/components/hospitales/HospitalFormModal';
import { HospitalesTable } from '@/components/hospitales/HospitalesTable';
import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { useHospitalesMutations } from '@/hooks/useHospitalesMutations';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { useHospitales } from '@/hooks/useUsuarios';
import { mensajeDeError } from '@/lib/api-errors';
import { aParametrosOrden } from '@/lib/tabla';
import type {
  CrearHospitalRequest,
  EditarHospitalRequest,
  FiltroHospitalEstado,
  Hospital,
} from '@/types/hospital';

type FormState =
  { modo: 'alta' } | { modo: 'edicion'; hospital: Hospital } | null;

const COLUMNAS_ORDEN = [
  'logo',
  'nombre',
  'cuit',
  'contacto',
  'direccion',
  'tolerancia',
  'estado',
] as const;

export default function Hospitales() {
  // Filtros en la URL (patrón de Pacientes): el listado es compartible.
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const estadoParam = searchParams.get('estado');
  const estado: FiltroHospitalEstado =
    estadoParam === 'baja' || estadoParam === 'todos' ? estadoParam : 'activos';
  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);
  // El input espeja el `q` de la URL; el server filtra recién al buscar (Enter).
  const [busqueda, setBusqueda] = useState(q);

  const tienePermiso = useTienePermiso();
  // La vista exige `hospitales.ver` (la ruta y la nav); la escritura, los de
  // gestión. Mismo patrón que `condiciones.gestionar` en Condiciones.
  const puedeCrear = tienePermiso('hospitales.crear');
  const puedeEditar = tienePermiso('hospitales.editar');
  // `hospitales.baja` gobierna la baja y la reactivación (patrón usuarios).
  const puedeBajar = tienePermiso('hospitales.baja');
  const puedeReactivar = puedeBajar;
  const puedeConfigurarLogo = tienePermiso('hospitales.configurar');

  const puedeVerHospitales = tienePermiso('hospitales.ver');
  const { hospitales, isPending, isError } = useHospitales(
    {
      q: q || undefined,
      estado,
      orden,
      direccion,
    },
    { enabled: puedeVerHospitales },
  );
  const mutaciones = useHospitalesMutations();

  const [form, setForm] = useState<FormState>(null);
  // Hospital elegido para la baja; `null` = sin diálogo abierto.
  const [hospitalABaja, setHospitalABaja] = useState<Hospital | null>(null);
  // Hospital elegido para la reactivación (alta lógica).
  const [hospitalAReactivar, setHospitalAReactivar] = useState<Hospital | null>(
    null,
  );

  const filtroActivo = Boolean(q) || estado !== 'activos';

  function setParam(nombre: string, valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor) {
      next.set(nombre, valor);
    } else {
      next.delete(nombre);
    }
    setSearchParams(next, { replace: true });
  }

  // La sección de logo del modal usa el hospital en edición (un alta todavía
  // no tiene id ni CUIT persistido).
  const hospitalEnEdicion = form?.modo === 'edicion' ? form.hospital : null;

  function cerrarForm() {
    setForm(null);
    mutaciones.crear.reset();
    mutaciones.actualizar.reset();
  }

  function guardar(payload: CrearHospitalRequest | EditarHospitalRequest) {
    if (form?.modo === 'alta') {
      mutaciones.crear.mutate(payload as CrearHospitalRequest, {
        // El modal se cierra recien cuando el server acepto.
        onSuccess: cerrarForm,
      });
    } else if (form?.modo === 'edicion') {
      mutaciones.actualizar.mutate(
        { id: form.hospital.id, payload: payload as EditarHospitalRequest },
        { onSuccess: cerrarForm },
      );
    }
  }

  function cerrarBaja() {
    setHospitalABaja(null);
    mutaciones.baja.reset();
  }

  function confirmarBaja() {
    if (!hospitalABaja) return;
    mutaciones.baja.mutate(hospitalABaja.id, { onSuccess: cerrarBaja });
  }

  function cerrarReactivar() {
    setHospitalAReactivar(null);
    mutaciones.reactivar.reset();
  }

  function confirmarReactivar() {
    if (!hospitalAReactivar) return;
    mutaciones.reactivar.mutate(hospitalAReactivar.id, {
      onSuccess: cerrarReactivar,
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Hospitales</h1>
          <p className="text-sm text-primary-dark/60">
            Gestión global de hospitales del sistema.
          </p>
        </div>
        {puedeCrear ? (
          <Button variant="primary" onPress={() => setForm({ modo: 'alta' })}>
            <Plus className="size-4" aria-hidden="true" />
            Nuevo hospital
          </Button>
        ) : null}
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          value={busqueda}
          onChange={setBusqueda}
          onSearch={(valor) => setParam('q', valor)}
          placeholder="Buscar por nombre o CUIT..."
          className="w-full max-w-md"
        />
        <Select
          name="estado"
          label="Estado"
          value={estado}
          onChange={(valor) => setParam('estado', valor)}
          options={[
            { value: 'activos', label: 'Activos' },
            { value: 'baja', label: 'Dados de baja' },
            { value: 'todos', label: 'Todos' },
          ]}
          className="w-48"
        />
      </div>

      <HospitalesTable
        className="overflow-x-scroll"
        hospitales={hospitales}
        isLoading={isPending}
        isError={isError}
        puedeEditar={puedeEditar}
        onEditar={(hospital) => setForm({ modo: 'edicion', hospital })}
        puedeBajar={puedeBajar}
        onBaja={setHospitalABaja}
        puedeReactivar={puedeReactivar}
        onReactivar={setHospitalAReactivar}
        emptyMessage={
          filtroActivo
            ? 'No hay hospitales que coincidan con el filtro.'
            : undefined
        }
        sortDescriptor={sortDescriptor}
        onSortChange={onSortChange}
      />

      <HospitalFormModal
        key={
          form
            ? form.modo === 'edicion'
              ? `edicion-${form.hospital.id}`
              : 'alta'
            : 'cerrado'
        }
        isOpen={form !== null}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarForm();
        }}
        modo={form?.modo ?? 'alta'}
        hospital={form?.modo === 'edicion' ? form.hospital : null}
        isSubmitting={
          form?.modo === 'alta'
            ? mutaciones.crear.isPending
            : mutaciones.actualizar.isPending
        }
        errorMessage={
          mensajeDeError(
            form?.modo === 'alta'
              ? (mutaciones.crear.error ?? null)
              : (mutaciones.actualizar.error ?? null),
          ) ?? undefined
        }
        onSubmit={guardar}
        puedeEditarLogo={puedeConfigurarLogo && hospitalEnEdicion !== null}
        onSubirLogo={
          hospitalEnEdicion
            ? (archivo) =>
                mutaciones.subirLogo.mutate({
                  id: hospitalEnEdicion.id,
                  archivo,
                })
            : undefined
        }
        onQuitarLogo={
          hospitalEnEdicion
            ? () => mutaciones.quitarLogo.mutate(hospitalEnEdicion.id)
            : undefined
        }
        isSubiendoLogo={
          mutaciones.subirLogo.isPending || mutaciones.quitarLogo.isPending
        }
        logoError={
          mensajeDeError(
            mutaciones.subirLogo.error ?? mutaciones.quitarLogo.error,
          ) ?? undefined
        }
      />

      <Modal
        isOpen={hospitalABaja !== null}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarBaja();
        }}
        title="Dar de baja el hospital"
        description="Baja lógica: los turnos, recetas y usuarios asociados se conservan."
        confirmLabel="Dar de baja"
        confirmVariant="danger-soft"
        isLoading={mutaciones.baja.isPending}
        onConfirm={confirmarBaja}
      >
        <p className="text-sm text-primary-dark/80">
          Se inhabilitará <strong>{hospitalABaja?.nombre}</strong> y dejará de
          aparecer en listados, selecciones y en las sesiones de sus usuarios.
        </p>
        {mutaciones.baja.error ? (
          <p role="alert" className="text-sm text-red-600">
            {mensajeDeError(mutaciones.baja.error)}
          </p>
        ) : null}
      </Modal>

      <Modal
        isOpen={hospitalAReactivar !== null}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarReactivar();
        }}
        title="Reactivar el hospital"
        description="Alta lógica: vuelve a estar activo en el sistema."
        confirmLabel="Reactivar"
        isLoading={mutaciones.reactivar.isPending}
        onConfirm={confirmarReactivar}
      >
        <p className="text-sm text-primary-dark/80">
          <strong>{hospitalAReactivar?.nombre}</strong> volverá a aparecer en
          los listados y en las sesiones de sus usuarios.
        </p>
        {mutaciones.reactivar.error ? (
          <p role="alert" className="text-sm text-red-600">
            {mensajeDeError(mutaciones.reactivar.error)}
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
