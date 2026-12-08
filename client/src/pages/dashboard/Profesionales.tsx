import { Button } from '@heroui/react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Briefcase, Plus, Stethoscope } from 'lucide-react';

import { SeleccionHospital } from '@/components/hospitales/SeleccionHospital';
import { ProfesionalEspecialidadesModal } from '@/components/profesionales/ProfesionalEspecialidadesModal';
import { ProfesionalFormModal } from '@/components/profesionales/ProfesionalFormModal';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useAbrirFormularioIA } from '@/context/ia-formularios';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import {
  useAsignarEspecialidad,
  useCrearProfesional,
  useEspecialidades,
  useProfesionales,
  useQuitarEspecialidad,
} from '@/hooks/useProfesionales';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';
import { aParametrosOrden } from '@/lib/tabla';
import {
  etiquetaSubtipo,
  type CrearProfesionalRequest,
  type Profesional,
} from '@/types/profesional';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN = [
  'apellido',
  'nombre',
  'tipo',
  'especialidades',
] as const;

export default function Profesionales() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tienePermiso = useTienePermiso();

  const {
    hospitalId,
    hospitalNombre,
    hospitales,
    isPending: isHospitalesLoading,
    setHospitalId,
    requiereSeleccion,
    esGlobal,
    puedeCambiarPorContexto,
  } = useHospitalScope();

  const especialidad = searchParams.get('especialidad') ?? '';
  const pagina = Math.max(1, Number(searchParams.get('pagina') ?? '1') || 1);
  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  const [seleccionado, setSeleccionado] = useState<Profesional | null>(null);
  const [formAbierto, setFormAbierto] = useState(false);
  const [formProfesional, setFormProfesional] = useState<Profesional | null>(
    null,
  );

  const puedeGestionar = tienePermiso('profesionales.gestionar');
  const puedeVerProfesionales = tienePermiso('profesionales.ver');

  const { especialidades } = useEspecialidades({
    enabled: puedeVerProfesionales || puedeGestionar,
  });
  const asignar = useAsignarEspecialidad();
  const quitar = useQuitarEspecialidad();
  const crear = useCrearProfesional();

  const query = useMemo(
    () => ({
      idEspecialidad: especialidad || undefined,
      idHospital: hospitalId || undefined,
      orden,
      direccion,
      pagina,
      porPagina: POR_PAGINA,
    }),
    [especialidad, hospitalId, orden, direccion, pagina],
  );

  const { data, isPending, isError, refetch } = useProfesionales(query, {
    enabled: puedeVerProfesionales,
  });

  function setParam(nombre: string, valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor) {
      next.set(nombre, valor);
    } else {
      next.delete(nombre);
    }
    if (nombre !== 'pagina') {
      next.delete('pagina');
    }
    setSearchParams(next, { replace: true });
  }

  async function actualizarSeleccion(idPersona: string) {
    const resultado = await refetch();
    const fila = resultado.data?.filas.find(
      (item) => item.idPersona === idPersona,
    );
    if (fila) setSeleccionado(fila);
  }

  async function asignarEspecialidad(idEspecialidad: string) {
    if (!seleccionado) return;
    const idPersona = seleccionado.idPersona;
    try {
      await asignar.mutateAsync({
        idPersona,
        idEspecialidad,
        idHospital: hospitalId || undefined,
      });
      await actualizarSeleccion(idPersona);
      quitar.reset();
    } catch {
      // El error ya quedó en la mutación: se muestra en la modal y el toast.
    }
  }

  async function quitarEspecialidad(idEspecialidad: string) {
    if (!seleccionado) return;
    const idPersona = seleccionado.idPersona;
    try {
      await quitar.mutateAsync({
        idPersona,
        idEspecialidad,
        idHospital: hospitalId || undefined,
      });
      await actualizarSeleccion(idPersona);
      asignar.reset();
    } catch {
      // El error ya quedó en la mutación: se muestra en la modal y el toast.
    }
  }

  function abrirNuevo() {
    crear.reset();
    setFormProfesional(null);
    setFormAbierto(true);
  }

  // La carga guiada siempre abre un alta nueva, nunca la edición de un profesional.
  useAbrirFormularioIA('profesional', () => {
    if (puedeGestionar) abrirNuevo();
  });

  function abrirProfesionAdicional(profesional: Profesional) {
    crear.reset();
    setFormProfesional(profesional);
    setFormAbierto(true);
  }

  function cerrarForm() {
    setFormAbierto(false);
    setFormProfesional(null);
    crear.reset();
  }

  async function guardar(payload: CrearProfesionalRequest) {
    try {
      await crear.mutateAsync(payload);
      cerrarForm();
    } catch {
      // El error ya quedó en la mutación: se muestra en la modal y el toast.
    }
  }

  const totalPaginas = Math.max(1, Math.ceil((data?.total ?? 0) / POR_PAGINA));

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Profesionales</h1>
          <p className="text-sm text-primary-dark/60">
            Directorio asistencial del hospital en alcance, con alta DNI-primero
            y gestión de especialidades.
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <HospitalScopeSelect
          hospitales={hospitales}
          value={hospitalId}
          onChange={(id) => {
            setHospitalId(id);
            setSeleccionado(null);
          }}
          isLoading={isHospitalesLoading}
          esGlobal={esGlobal}
          puedeCambiarPorContexto={puedeCambiarPorContexto}
          className="w-full sm:w-[22rem] lg:w-[28rem]"
        />
        {puedeGestionar ? (
          <Button
            variant="primary"
            isDisabled={!hospitalId || requiereSeleccion}
            onPress={abrirNuevo}
          >
            <Plus className="size-4" aria-hidden="true" />
            Nuevo profesional
          </Button>
        ) : null}
      </div>

      {requiereSeleccion && puedeGestionar ? (
        <SeleccionHospital
          hospitales={hospitales}
          isLoading={isHospitalesLoading}
          onSelect={(id) => setHospitalId(id)}
          titulo="Elegí un hospital para dar de alta profesionales"
        />
      ) : null}

      {!puedeVerProfesionales ? (
        <p
          role="alert"
          className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/70"
        >
          Tu rol actual no tiene permiso para ver profesionales.
        </p>
      ) : requiereSeleccion ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/70">
          Elegí un hospital en el selector para ver el directorio de
          profesionales.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Select
              name="especialidad"
              label="Especialidad"
              value={especialidad}
              onChange={(valor) => setParam('especialidad', valor)}
              className="w-72"
              options={[
                { value: '', label: 'Todas las especialidades' },
                ...especialidades.map((item) => ({
                  value: item.id,
                  label: item.nombre,
                })),
              ]}
            />
          </div>

          <p className="rounded-lg border border-border bg-pure-white px-4 py-3 text-sm text-primary-dark/70">
            El alta crea la ficha asistencial, la cuenta cuando falta y el rol
            en el hospital seleccionado. Las autorizaciones adicionales se
            administran en <strong>Usuarios</strong>.
          </p>

          <DataTable<Profesional>
            ariaLabel="Profesionales"
            sorting="server"
            sortDescriptor={sortDescriptor}
            onSortChange={onSortChange}
            columns={[
              {
                key: 'apellido',
                header: 'Apellido',
                sortValue: (profesional) => profesional.apellido,
                render: (profesional) => (
                  <span className="font-medium">{profesional.apellido}</span>
                ),
              },
              {
                key: 'nombre',
                header: 'Nombre',
                sortValue: (profesional) => profesional.nombre,
                render: (profesional) => (
                  <span className="text-sm text-primary-dark/80">
                    {profesional.nombre}
                  </span>
                ),
              },
              {
                key: 'tipo',
                header: 'Tipo',
                sortValue: (profesional) => etiquetaSubtipo(profesional.tipo),
                render: (profesional) => etiquetaSubtipo(profesional.tipo),
              },
              {
                key: 'especialidades',
                header: 'Especialidades',
                sortValue: (profesional) =>
                  profesional.especialidadIds
                    .map(
                      (id) =>
                        especialidades.find((item) => item.id === id)?.nombre ??
                        id,
                    )
                    .join(' '),
                render: (profesional) => (
                  <div className="flex max-w-96 flex-wrap gap-1">
                    {profesional.especialidadIds.length === 0 ? (
                      <span className="text-sm text-primary-dark/50">—</span>
                    ) : (
                      profesional.especialidadIds.map((id) => (
                        <span
                          key={id}
                          className="rounded-full bg-primary-lighter/60 px-2 py-0.5 text-xs"
                        >
                          {especialidades.find((item) => item.id === id)
                            ?.nombre ?? id}
                        </span>
                      ))
                    )}
                  </div>
                ),
              },
            ]}
            items={data?.filas ?? []}
            rowKey={(profesional) => profesional.idPersona}
            isLoading={isPending}
            isError={isError}
            isEmpty={(data?.filas ?? []).length === 0}
            emptyMessage="No hay profesionales con los filtros aplicados."
            errorMessage="No se pudo cargar el directorio de profesionales."
            onRetry={() => void refetch()}
            actions={
              puedeGestionar
                ? {
                    header: 'Acciones',
                    render: (profesional) => (
                      <ActionMenu
                        ariaLabel={`Acciones de ${profesional.nombre} ${profesional.apellido}`}
                        items={[
                          {
                            id: 'profesion',
                            label: 'Profesión adicional',
                            icon: <Briefcase className="size-4" />,
                            onAction: () =>
                              abrirProfesionAdicional(profesional),
                          },
                          {
                            id: 'especialidades',
                            label: 'Especialidades',
                            icon: <Stethoscope className="size-4" />,
                            onAction: () => {
                              asignar.reset();
                              quitar.reset();
                              setSeleccionado(profesional);
                            },
                          },
                        ]}
                      />
                    ),
                  }
                : undefined
            }
          />

          {data && totalPaginas > 1 ? (
            <Pagination
              pagina={pagina}
              totalPaginas={totalPaginas}
              isLoading={isPending}
              onPageChange={(valor) => setParam('pagina', String(valor))}
              renderInfo={(paginaActual, total) =>
                `Página ${paginaActual} de ${total} · ${data.total} profesionales`
              }
            />
          ) : null}

          <ProfesionalEspecialidadesModal
            key={seleccionado?.idPersona ?? 'cerrada'}
            profesional={seleccionado}
            isOpen={seleccionado !== null}
            onOpenChange={(abierto) => {
              if (!abierto) {
                setSeleccionado(null);
                asignar.reset();
                quitar.reset();
              }
            }}
            especialidades={especialidades}
            isSubmitting={asignar.isPending || quitar.isPending}
            errorMessage={
              asignar.error
                ? mensajeDeError(asignar.error)
                : quitar.error
                  ? mensajeDeError(quitar.error)
                  : undefined
            }
            onAsignar={(idEspecialidad) =>
              void asignarEspecialidad(idEspecialidad)
            }
            onQuitar={(idEspecialidad) =>
              void quitarEspecialidad(idEspecialidad)
            }
          />

          {formAbierto ? (
            <ProfesionalFormModal
              isOpen
              onOpenChange={(abierto) => {
                if (!abierto) cerrarForm();
              }}
              hospitalId={hospitalId}
              hospitalNombre={hospitalNombre}
              especialidades={especialidades}
              documentoInicial={
                formProfesional ? String(formProfesional.numeroDocumento) : ''
              }
              subtiposExcluidos={
                formProfesional?.tipo ? [formProfesional.tipo] : []
              }
              isSubmitting={crear.isPending}
              errorMessage={
                crear.error ? mensajeDeError(crear.error) : undefined
              }
              onSubmit={(payload) => void guardar(payload)}
            />
          ) : null}
        </>
      )}
    </section>
  );
}
