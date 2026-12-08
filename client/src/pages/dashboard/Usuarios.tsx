import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { BajaConfirmModal } from '@/components/usuarios/BajaConfirmModal';
import { ResetPasswordUsuarioModal } from '@/components/usuarios/ResetPasswordUsuarioModal';
import { UsuarioFormModal } from '@/components/usuarios/UsuarioFormModal';
import type { PayloadUsuarioForm } from '@/components/usuarios/UsuarioFormModal';
import { UsuarioRolesModal } from '@/components/usuarios/UsuarioRolesModal';
import { UsuariosTable } from '@/components/usuarios/UsuariosTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { useVista } from '@/context/VistaContextValue';
import { useEspecialidades } from '@/hooks/useProfesionales';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import {
  useHospitales,
  useUsuarioDetalle,
  useUsuarios,
} from '@/hooks/useUsuarios';
import { useUsuariosMutations } from '@/hooks/useUsuariosMutations';
import { detalleDe, erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import { ApiError } from '@/lib/http';
import { aParametrosOrden } from '@/lib/tabla';
import {
  ETIQUETAS_ESTADO,
  ETIQUETAS_ROL,
  ROLES_ASIGNABLES,
  esRolGlobal,
  type ActualizarUsuarioRequest,
  type AgregarRolRequest,
  type AsignacionUsuario,
  type CrearUsuarioRequest,
  type EstadoUsuario,
  rolesOtorgables,
  type ResetPasswordUsuarioRequest,
  type RolAsignable,
  type Usuario,
} from '@/types/usuario';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN = [
  'apellido',
  'nombre',
  'documento',
  'email',
  'estado',
  'roles',
  'hospitales',
] as const;

type FormState =
  { modo: 'alta' } | { modo: 'edicion'; usuario: Usuario } | null;

type BajaState = { modo: 'baja' | 'reactivar'; usuario: Usuario } | null;

type FichaState = { usuario: Usuario; tab: 'cuenta' | 'roles' } | null;

export default function Usuarios() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();

  const esSuperAdminGlobal =
    vistaActiva?.nombre === 'SUPER_ADMIN' && vistaActiva.idHospital === null;
  const hospitalVista = vistaActiva?.idHospital ?? '';
  const hospitalParam = searchParams.get('hospitalId') ?? '';
  const hospitalScope = esSuperAdminGlobal ? hospitalParam : hospitalVista;

  const pagina = Math.max(1, Number(searchParams.get('pagina') ?? '1') || 1);
  const q = searchParams.get('q') ?? '';
  const rol = (searchParams.get('rol') ?? '') as RolAsignable | '';
  const estadoParam = searchParams.get('estado');
  const estado: EstadoUsuario =
    estadoParam === 'bajas' || estadoParam === 'todos'
      ? estadoParam
      : 'activos';
  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  const [busqueda, setBusqueda] = useState(q);
  const [formState, setFormState] = useState<FormState>(null);
  const [ficha, setFicha] = useState<FichaState>(null);
  const [bajaState, setBajaState] = useState<BajaState>(null);
  const [resetUsuario, setResetUsuario] = useState<Usuario | null>(null);
  const [asignacionEnCurso, setAsignacionEnCurso] = useState<string | null>(
    null,
  );
  // Ultimo alta enviada: permite reintentar la vinculacion cuando el DNI
  // pertenece a una persona creada por recepcion sin cuenta.
  const [altaPendiente, setAltaPendiente] =
    useState<CrearUsuarioRequest | null>(null);

  const puedeCrear = tienePermiso('usuarios.crear');
  const puedeEditar = tienePermiso('usuarios.editar');
  const puedeGestionarRoles = tienePermiso('usuarios.gestionar_roles');
  const puedeCambiarEstado =
    esSuperAdminGlobal && tienePermiso('usuarios.dar_de_baja');

  const puedeVerUsuarios = tienePermiso('usuarios.ver');
  const rolesPermitidos = useMemo(
    // El backend autoriza con el rol de la vista activa (`X-Rol-Activo`), no con
    // todos los roles de la sesión: la UI debe ofrecer exactamente ese nivel.
    () => rolesOtorgables(vistaActiva?.nombre ? [vistaActiva.nombre] : []),
    [vistaActiva],
  );
  const { especialidades } = useEspecialidades({
    enabled: puedeCrear || puedeGestionarRoles,
  });
  const { hospitales } = useHospitales();
  // El HOSPITAL_ADMIN solo puede operar sobre su hospital activo; no se le
  // ofrece el resto de sus asignaciones en el formulario.
  const hospitalesForm = esSuperAdminGlobal
    ? hospitales
    : hospitales.filter((hospital) => hospital.id === hospitalVista);

  const query = useMemo(
    () => ({
      hospitalId: hospitalScope || undefined,
      q: q || undefined,
      rol: rol || undefined,
      estado,
      orden,
      direccion,
      pagina,
      porPagina: POR_PAGINA,
    }),
    [hospitalScope, q, rol, estado, orden, direccion, pagina],
  );

  const { data, isPending, isError, refetch } = useUsuarios(query, {
    enabled: puedeVerUsuarios,
  });

  const fichaDetalle = useUsuarioDetalle(
    ficha?.usuario.id ?? null,
    hospitalScope || undefined,
  );
  const edicionDetalle = useUsuarioDetalle(
    formState?.modo === 'edicion' ? formState.usuario.id : null,
    hospitalScope || undefined,
  );

  const mutaciones = useUsuariosMutations();
  const erroresForm = erroresPorCampo(
    mutaciones.crear.error ?? mutaciones.actualizar.error,
  );
  const erroresRoles = erroresPorCampo(mutaciones.agregarRol.error);
  const errorRoles =
    mensajeDeError(mutaciones.quitarRol.error) ??
    mensajeDeError(mutaciones.agregarRol.error);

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
    setFormState(null);
    setAltaPendiente(null);
    mutaciones.crear.reset();
    mutaciones.actualizar.reset();
    mutaciones.reactivar.reset();
  }

  async function enviarForm(
    payload: PayloadUsuarioForm,
    opciones: { reutilizarPersona?: boolean } = {},
  ) {
    try {
      if (payload.modo === 'alta') {
        const data: CrearUsuarioRequest = opciones.reutilizarPersona
          ? { ...payload.data, reutilizarPersona: true }
          : payload.data;
        // Se guarda para reintentar la vinculacion si el DNI pertenece a una
        // persona sin cuenta.
        setAltaPendiente(payload.data);
        await mutaciones.crear.mutateAsync({
          hospitalId: hospitalScope || undefined,
          payload: data,
        });
      } else {
        const usuario =
          formState?.modo === 'edicion' ? formState.usuario : null;
        if (!usuario) return;

        const data: ActualizarUsuarioRequest = payload.data;
        await mutaciones.actualizar.mutateAsync({
          idUsuario: usuario.id,
          hospitalId: hospitalScope || undefined,
          payload: data,
        });
      }
      cerrarForm();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el formulario y en el toast.
    }
  }

  const errorCrear = mutaciones.crear.error;
  const esInactivo =
    errorCrear instanceof ApiError &&
    errorCrear.code === 'USUARIO_INACTIVO_DETECTADO';
  const esSinUsuario =
    errorCrear instanceof ApiError && errorCrear.code === 'PERSONA_SIN_USUARIO';
  const idUsuarioInactivo = detalleDe(errorCrear, 'idUsuario');

  async function reactivarDesdeAlta(idUsuario: string) {
    try {
      await mutaciones.reactivar.mutateAsync({
        idUsuario,
        hospitalId: hospitalScope || undefined,
      });
      cerrarForm();
    } catch {
      // El error ya quedo en la mutacion y se muestra en el toast.
    }
  }

  function vincularPersona() {
    if (!altaPendiente) return;
    void enviarForm(
      { modo: 'alta', data: altaPendiente },
      { reutilizarPersona: true },
    );
  }

  async function confirmarResetPassword(payload: ResetPasswordUsuarioRequest) {
    if (!resetUsuario) return;
    try {
      await mutaciones.resetearPassword.mutateAsync({
        idUsuario: resetUsuario.id,
        hospitalId: hospitalScope || undefined,
        payload,
      });
      setResetUsuario(null);
      mutaciones.resetearPassword.reset();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el modal y en el toast.
    }
  }

  async function confirmarBaja() {
    if (!bajaState) return;
    const { modo, usuario } = bajaState;

    try {
      if (modo === 'baja') {
        await mutaciones.darDeBaja.mutateAsync({
          idUsuario: usuario.id,
          hospitalId: hospitalScope || undefined,
        });
      } else {
        await mutaciones.reactivar.mutateAsync({
          idUsuario: usuario.id,
          hospitalId: hospitalScope || undefined,
        });
      }
      setBajaState(null);
    } catch {
      // El error ya quedo en la mutacion: se muestra en el modal y en el toast.
    }
  }

  async function quitarRol(asignacion: AsignacionUsuario) {
    if (!ficha) return;
    setAsignacionEnCurso(asignacion.id);
    try {
      await mutaciones.quitarRol.mutateAsync({
        idUsuario: ficha.usuario.id,
        hospitalId: hospitalScope || undefined,
        idAsignacion: asignacion.id,
      });
      await fichaDetalle.refetch();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el modal y en el toast.
    } finally {
      setAsignacionEnCurso(null);
    }
  }

  async function agregarRol(payload: AgregarRolRequest) {
    if (!ficha) return;
    try {
      await mutaciones.agregarRol.mutateAsync({
        idUsuario: ficha.usuario.id,
        hospitalId: hospitalScope || undefined,
        payload,
      });
      await fichaDetalle.refetch();
    } catch {
      // El error ya quedo en la mutacion: se muestra en el modal y en el toast.
    }
  }

  function cerrarFicha() {
    setFicha(null);
    setAsignacionEnCurso(null);
    mutaciones.agregarRol.reset();
    mutaciones.quitarRol.reset();
  }

  const submittingForm =
    mutaciones.crear.isPending || mutaciones.actualizar.isPending;
  const submittingBaja =
    mutaciones.darDeBaja.isPending || mutaciones.reactivar.isPending;

  const avisoForm = esInactivo ? (
    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p>
        El documento pertenece a un usuario dado de baja.
        {puedeCambiarEstado
          ? ' Reactivalo para devolverle el acceso.'
          : ' Solo un administrador global puede reactivarlo.'}
      </p>
      {puedeCambiarEstado && idUsuarioInactivo ? (
        <Button
          size="sm"
          variant="outline"
          isDisabled={mutaciones.reactivar.isPending}
          onPress={() => void reactivarDesdeAlta(idUsuarioInactivo)}
        >
          Reactivar usuario
        </Button>
      ) : null}
    </div>
  ) : esSinUsuario ? (
    <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
      <p>
        Ya existe una persona con ese documento sin usuario. Podés crearle la
        cuenta reutilizando sus datos.
      </p>
      <Button
        size="sm"
        variant="primary"
        isDisabled={!altaPendiente || mutaciones.crear.isPending}
        onPress={vincularPersona}
      >
        Asociar usuario
      </Button>
    </div>
  ) : undefined;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Usuarios</h1>
          <p className="text-sm text-primary-dark/60">
            Cuentas de acceso, roles de seguridad y autorizaciones por hospital.
          </p>
        </div>

        {puedeCrear ? (
          <Button
            variant="primary"
            onPress={() => {
              setAltaPendiente(null);
              mutaciones.crear.reset();
              setFormState({ modo: 'alta' });
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            Nueva cuenta
          </Button>
        ) : null}
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          value={busqueda}
          onChange={setBusqueda}
          onSearch={(valor) => setParam('q', valor)}
          placeholder="Buscar por nombre, apellido, documento o email..."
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
            ...ROLES_ASIGNABLES.filter(
              (item) => esSuperAdminGlobal || !esRolGlobal(item),
            ).map((item) => ({
              value: item,
              label: ETIQUETAS_ROL[item],
            })),
          ]}
        />

        <Select
          name="estado"
          label="Estado de cuenta"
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

        {esSuperAdminGlobal ? (
          <Select
            name="hospitalId"
            label="Hospital"
            value={hospitalParam}
            onChange={(valor) => setParam('hospitalId', valor)}
            className="w-64"
            options={[
              { value: '', label: 'Todos los hospitales' },
              ...hospitales.map((hospital) => ({
                value: hospital.id,
                label: hospital.nombre,
              })),
            ]}
          />
        ) : null}
      </div>

      {esSuperAdminGlobal ? (
        <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          Estás operando como administrador global. Podés listar todas las
          cuentas o filtrar por hospital, y asignar roles administrativos.
        </p>
      ) : (
        <p className="rounded-lg border border-border bg-pure-white px-4 py-3 text-sm text-primary-dark/70">
          El listado muestra las cuentas con asignación activa en{' '}
          <strong>{vistaActiva?.hospitalNombre ?? 'tu hospital'}</strong>. Los
          roles administrativos solo los gestiona un administrador global.
        </p>
      )}

      <UsuariosTable
        usuarios={data?.items ?? []}
        isLoading={isPending}
        isError={isError}
        onRetry={() => void refetch()}
        onVerDetalle={(usuario) => setFicha({ usuario, tab: 'cuenta' })}
        onEditar={(usuario) => setFormState({ modo: 'edicion', usuario })}
        onGestionarRoles={(usuario) => setFicha({ usuario, tab: 'roles' })}
        onBaja={(usuario) => setBajaState({ modo: 'baja', usuario })}
        onReactivar={(usuario) => setBajaState({ modo: 'reactivar', usuario })}
        onResetPassword={
          puedeEditar ? (usuario) => setResetUsuario(usuario) : undefined
        }
        puedeEditar={puedeEditar}
        puedeGestionarRoles={puedeGestionarRoles}
        puedeCambiarEstado={puedeCambiarEstado}
        sortDescriptor={sortDescriptor}
        onSortChange={onSortChange}
      />

      {data && data.totalPaginas > 1 ? (
        <Pagination
          pagina={data.pagina}
          totalPaginas={data.totalPaginas}
          isLoading={isPending}
          onPageChange={(valor) => setParam('pagina', String(valor), false)}
          renderInfo={(paginaActual, totalPaginas) =>
            `Página ${paginaActual} de ${totalPaginas} · ${data.total} usuarios`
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
          usuario={
            formState.modo === 'edicion'
              ? (edicionDetalle.data ?? formState.usuario)
              : null
          }
          hospitales={hospitalesForm}
          hospitalActivoId={hospitalScope || null}
          esSuperAdminGlobal={esSuperAdminGlobal}
          rolesPermitidos={rolesPermitidos}
          especialidades={especialidades}
          isSubmitting={submittingForm}
          errores={erroresForm}
          aviso={avisoForm}
          onSubmit={(payload) => void enviarForm(payload)}
        />
      ) : null}

      {ficha ? (
        <UsuarioRolesModal
          key={`${ficha.usuario.id}:${ficha.tab}`}
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarFicha();
          }}
          usuario={fichaDetalle.data ?? null}
          isLoading={fichaDetalle.isPending}
          hospitales={hospitalesForm}
          hospitalActivoId={hospitalScope || null}
          esSuperAdminGlobal={esSuperAdminGlobal}
          rolesPermitidos={rolesPermitidos}
          especialidades={especialidades}
          initialTab={ficha.tab}
          puedeGestionar={puedeGestionarRoles}
          quittingId={asignacionEnCurso}
          isAdding={mutaciones.agregarRol.isPending}
          errores={erroresRoles}
          errorMessage={errorRoles}
          onQuitarRol={(asignacion) => void quitarRol(asignacion)}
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

      {resetUsuario ? (
        <ResetPasswordUsuarioModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) {
              setResetUsuario(null);
              mutaciones.resetearPassword.reset();
            }
          }}
          usuario={resetUsuario}
          isSubmitting={mutaciones.resetearPassword.isPending}
          errorMessage={mensajeDeError(mutaciones.resetearPassword.error)}
          onSubmit={(payload) => void confirmarResetPassword(payload)}
        />
      ) : null}
    </section>
  );
}
