import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { ToleranciaForm } from '@/components/hospitales/ToleranciaForm';
import { ProfesionalEspecialidadesModal } from '@/components/profesionales/ProfesionalEspecialidadesModal';
import { BajaConfirmModal } from '@/components/usuarios/BajaConfirmModal';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { UsuarioFormModal } from '@/components/usuarios/UsuarioFormModal';
import type { PayloadUsuarioForm } from '@/components/usuarios/UsuarioFormModal';
import { UsuarioRolesModal } from '@/components/usuarios/UsuarioRolesModal';
import { UsuariosTable } from '@/components/usuarios/UsuariosTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import {
  useActualizarConfiguracionHospital,
  useConfiguracionHospital,
} from '@/hooks/useHospitalConfig';
import {
  useAsignarEspecialidad,
  useEspecialidades,
} from '@/hooks/useProfesionales';
import {
  useHospitales,
  useUsuarios,
  useUsuarioDetalle,
} from '@/hooks/useUsuarios';
import { useUsuariosMutations } from '@/hooks/useUsuariosMutations';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import type { Profesional } from '@/types/profesional';
import {
  ETIQUETAS_ESTADO,
  ETIQUETAS_ROL,
  ROLES_ASIGNABLES,
  type EstadoUsuario,
  type RolAsignable,
  type Usuario,
} from '@/types/usuario';

const POR_PAGINA = 20;

type FormState =
  { modo: 'alta' } | { modo: 'edicion'; usuario: Usuario } | null;

type BajaState = { modo: 'baja' | 'reactivar'; usuario: Usuario } | null;

export default function Profesionales() {
  const [searchParams, setSearchParams] = useSearchParams();
  const hospitalId = searchParams.get('hospitalId') ?? '';

  const pagina = Number(searchParams.get('pagina') ?? '1');
  const q = searchParams.get('q') ?? '';
  const rol = (searchParams.get('rol') ?? '') as RolAsignable | '';
  const estado = (searchParams.get('estado') ?? 'activos') as EstadoUsuario;

  const { hospitales, isPending: isHospitalesLoading } = useHospitales();

  // La tolerancia del turno es config de hospital: HOSPITAL_ADMIN la ajusta
  // sobre el hospital activo del picker; solo si tiene `hospitales.configurar`.
  const tienePermiso = useTienePermiso();
  const puedeConfigurarHospital =
    tienePermiso('hospitales.configurar') && hospitalId !== '';
  const configHospital = useConfiguracionHospital(
    puedeConfigurarHospital ? hospitalId : null,
  );
  const mutacionConfig = useActualizarConfiguracionHospital();

  // Asignacion de especialidades: solo quien gestiona profesionales puede
  // asignarlas (medicos). El catalogo y la mutacion son los que ya usaba la
  // vista anterior /dashboard/profesionales.
  const puedeGestionarProfesionales = tienePermiso('profesionales.gestionar');
  const { especialidades } = useEspecialidades();
  const asignar = useAsignarEspecialidad();

  const [busqueda, setBusqueda] = useState(q);
  const [formState, setFormState] = useState<FormState>(null);
  const [bajaState, setBajaState] = useState<BajaState>(null);
  const [rolesUsuario, setRolesUsuario] = useState<Usuario | null>(null);
  const [rolEnCurso, setRolEnCurso] = useState<string | null>(null);
  const [especialidadesUsuario, setEspecialidadesUsuario] =
    useState<Usuario | null>(null);

  const query = useMemo(
    () => ({
      hospitalId,
      q: q || undefined,
      rol: rol || undefined,
      estado,
      pagina: pagina || 1,
      porPagina: POR_PAGINA,
    }),
    [hospitalId, q, rol, estado, pagina],
  );

  const { data, isPending, isError, refetch } = useUsuarios(query);
  const detalle = useUsuarioDetalle(rolesUsuario?.id ?? null, hospitalId);

  const mutaciones = useUsuariosMutations();
  const erroresForm = erroresPorCampo(
    mutaciones.crear.error ?? mutaciones.actualizar.error,
  );
  const erroresRoles = erroresPorCampo(mutaciones.agregarRol.error);

  // La fila del listado trae el subtipo y las especialidades de la persona,
  // asi la modal de asignacion no necesita un fetch extra.
  const profesional: Profesional | null = especialidadesUsuario
    ? {
        idPersona: especialidadesUsuario.personaId,
        nombre: especialidadesUsuario.nombre,
        apellido: especialidadesUsuario.apellido,
        tipo: especialidadesUsuario.tipo ?? null,
        especialidadIds: especialidadesUsuario.especialidadIds ?? [],
      }
    : null;

  // El hospital activo vive en la URL para que el listado sea compartible.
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

  // Con un solo hospital no hay selector (queda oculto), asi que se elige solo
  // para que la seccion tenga ambito y la tabla pueda consultar.
  useEffect(() => {
    if (hospitalId || hospitales.length === 0) return;
    const next = new URLSearchParams(searchParams);
    next.set('hospitalId', hospitales[0].id);
    setSearchParams(next, { replace: true });
  }, [hospitalId, hospitales, searchParams, setSearchParams]);

  function cerrarForm() {
    setFormState(null);
    mutaciones.crear.reset();
    mutaciones.actualizar.reset();
  }

  async function enviarForm(payload: PayloadUsuarioForm) {
    try {
      if (payload.modo === 'alta') {
        await mutaciones.crear.mutateAsync({
          hospitalId,
          payload: payload.data,
        });
      } else {
        const usuario =
          formState?.modo === 'edicion' ? formState.usuario : null;
        if (!usuario) return;

        await mutaciones.actualizar.mutateAsync({
          idUsuario: usuario.id,
          hospitalId,
          payload: payload.data,
        });
      }
      cerrarForm();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el formulario y en el toast.
    }
  }

  async function confirmarBaja() {
    if (!bajaState) return;
    const { modo, usuario } = bajaState;

    try {
      if (modo === 'baja') {
        await mutaciones.darDeBaja.mutateAsync({
          idUsuario: usuario.id,
          hospitalId,
        });
      } else {
        await mutaciones.reactivar.mutateAsync({
          idUsuario: usuario.id,
          hospitalId,
        });
      }
      setBajaState(null);
    } catch {
      // El error ya quedo en la mutacion: se muestra en el modal y en el toast.
    }
  }

  async function quitarRol(rolNombre: string) {
    if (!rolesUsuario) return;
    setRolEnCurso(rolNombre);
    try {
      await mutaciones.quitarRol.mutateAsync({
        idUsuario: rolesUsuario.id,
        hospitalId,
        rol: rolNombre,
      });
      await detalle.refetch();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el toast.
    } finally {
      setRolEnCurso(null);
    }
  }

  async function agregarRol(payload: {
    rol: RolAsignable;
    numeroMatricula?: string;
  }) {
    if (!rolesUsuario) return;
    try {
      await mutaciones.agregarRol.mutateAsync({
        idUsuario: rolesUsuario.id,
        hospitalId,
        payload,
      });
      await detalle.refetch();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el modal y en el toast.
    }
  }

  const submittingForm =
    mutaciones.crear.isPending || mutaciones.actualizar.isPending;
  const submittingBaja =
    mutaciones.darDeBaja.isPending || mutaciones.reactivar.isPending;

  async function guardarTolerancia(minutosTolerancia: number) {
    try {
      await mutacionConfig.mutateAsync({
        idHospital: hospitalId,
        minutosTolerancia,
      });
    } catch {
      // El error ya quedo en la mutacion: se muestra en el toast y el form.
    }
  }

  function cerrarEspecialidades() {
    setEspecialidadesUsuario(null);
    asignar.reset();
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Profesionales</h1>
          <p className="text-sm text-primary-dark/60">
            Gestión de profesionales y roles por hospital
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-6">
            <HospitalScopeSelect
              hospitales={hospitales}
              value={hospitalId}
              onChange={(id) => setParam('hospitalId', id)}
              isLoading={isHospitalesLoading}
              className="w-64"
            />
            <Button
              variant="primary"
              isDisabled={!hospitalId}
              onPress={() => setFormState({ modo: 'alta' })}
            >
              <Plus className="size-4" aria-hidden="true" />
              Alta profesional
            </Button>
          </div>
          {puedeConfigurarHospital ? (
            <ToleranciaForm
              hospitalId={hospitalId}
              valorActual={
                configHospital.configuracion?.minutosTolerancia ?? null
              }
              isLoading={configHospital.isPending}
              isSubmitting={mutacionConfig.isPending}
              errorMessage={
                mutacionConfig.error
                  ? mensajeDeError(mutacionConfig.error)
                  : undefined
              }
              onGuardar={guardarTolerancia}
            />
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          value={busqueda}
          onChange={setBusqueda}
          onSearch={(valor) => setParam('q', valor)}
          isLoading={isPending}
          className="min-w-64 flex-1"
        />

        <Select
          name="rol"
          label="Rol"
          value={rol}
          onChange={(valor) => setParam('rol', valor)}
          className="w-52"
          options={[
            { value: '', label: 'Todos los roles' },
            ...ROLES_ASIGNABLES.map((item) => ({
              value: item,
              label: ETIQUETAS_ROL[item],
            })),
          ]}
        />

        <Select
          name="estado"
          label="Estado"
          value={estado}
          onChange={(valor) =>
            setParam('estado', valor === 'activos' ? '' : valor)
          }
          className="w-48"
          options={[
            { value: 'activos', label: ETIQUETAS_ESTADO.activos },
            { value: 'bajas', label: ETIQUETAS_ESTADO.bajas },
            { value: 'todos', label: ETIQUETAS_ESTADO.todos },
          ]}
        />
      </div>

      {!hospitalId ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
          {isHospitalesLoading
            ? 'Cargando hospitales...'
            : 'Elegi un hospital para ver sus profesionales.'}
        </p>
      ) : (
        <UsuariosTable
          usuarios={data?.items ?? []}
          isLoading={isPending}
          isError={isError}
          onRetry={() => void refetch()}
          onEditar={(usuario) => setFormState({ modo: 'edicion', usuario })}
          onGestionarRoles={setRolesUsuario}
          puedeGestionarProfesionales={puedeGestionarProfesionales}
          onGestionarEspecialidades={setEspecialidadesUsuario}
          onBaja={(usuario) => setBajaState({ modo: 'baja', usuario })}
          onReactivar={(usuario) =>
            setBajaState({ modo: 'reactivar', usuario })
          }
        />
      )}

      {data && data.totalPaginas > 1 ? (
        <Pagination
          pagina={data.pagina}
          totalPaginas={data.totalPaginas}
          isLoading={isPending}
          onPageChange={(valor) => setParam('pagina', String(valor), false)}
          renderInfo={(pagina, totalPaginas) =>
            `Pagina ${pagina} de ${totalPaginas} · ${data.total} profesionales`
          }
        />
      ) : null}

      {formState ? (
        <UsuarioFormModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarForm();
          }}
          modo={formState.modo}
          usuario={formState.modo === 'edicion' ? formState.usuario : null}
          isSubmitting={submittingForm}
          errores={erroresForm}
          onSubmit={(payload) => void enviarForm(payload)}
        />
      ) : null}

      {rolesUsuario ? (
        <UsuarioRolesModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) {
              setRolesUsuario(null);
              mutaciones.agregarRol.reset();
              mutaciones.quitarRol.reset();
            }
          }}
          usuario={detalle.data ?? null}
          isLoading={detalle.isPending}
          quittingRol={rolEnCurso}
          isAdding={mutaciones.agregarRol.isPending}
          errores={erroresRoles}
          onQuitarRol={(rolNombre) => void quitarRol(rolNombre)}
          onAgregarRol={(payload) => void agregarRol(payload)}
        />
      ) : null}

      {bajaState ? (
        <BajaConfirmModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) {
              setBajaState(null);
              mutaciones.darDeBaja.reset();
              mutaciones.reactivar.reset();
            }
          }}
          usuario={bajaState.usuario}
          modo={bajaState.modo}
          isSubmitting={submittingBaja}
          errorMessage={mensajeDeError(
            bajaState.modo === 'baja'
              ? mutaciones.darDeBaja.error
              : mutaciones.reactivar.error,
          )}
          onConfirm={() => void confirmarBaja()}
        />
      ) : null}

      {especialidadesUsuario ? (
        <ProfesionalEspecialidadesModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarEspecialidades();
          }}
          profesional={profesional}
          especialidades={especialidades}
          isSubmitting={asignar.isPending}
          errorMessage={mensajeDeError(asignar.error)}
          onAsignar={(valor) => {
            if (!profesional) return;
            asignar.mutate(
              {
                idPersona: profesional.idPersona,
                idEspecialidad: valor,
              },
              { onSuccess: cerrarEspecialidades },
            );
          }}
        />
      ) : null}
    </section>
  );
}
