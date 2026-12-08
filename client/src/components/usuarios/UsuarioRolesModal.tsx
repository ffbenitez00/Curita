import { Button, Chip, Input } from '@heroui/react';
import { Building2, Globe, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { ActionMenu } from '@/components/ui/ActionMenu';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import type { Especialidad } from '@/types/profesional';
import {
  ETIQUETAS_ROL,
  ROLES_ASIGNABLES,
  esRolGlobal,
  esRolProfesional,
  type AgregarRolRequest,
  type AsignacionUsuario,
  type HospitalResumen,
  type RolAsignable,
  type UsuarioDetalle,
} from '@/types/usuario';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  usuario: UsuarioDetalle | null;
  isLoading?: boolean;
  hospitales: HospitalResumen[];
  hospitalActivoId?: string | null;
  esSuperAdminGlobal?: boolean;
  /** Roles que el actor puede otorgar según su jerarquía. */
  rolesPermitidos?: RolAsignable[];
  /** Catálogo para las especialidades de MEDICO. */
  especialidades?: Especialidad[];
  /** Pestaña inicial: la tabla abre la ficha o directamente las autorizaciones. */
  initialTab?: 'cuenta' | 'roles';
  /** `usuarios.gestionar_roles`: sin esto la ficha es solo lectura. */
  puedeGestionar?: boolean;
  /** Asignación en curso de revocación. */
  quittingId?: string | null;
  isAdding?: boolean;
  errores?: Record<string, string>;
  /** Error global de la última operación (p. ej. última asignación activa). */
  errorMessage?: string;
  onQuitarRol: (asignacion: AsignacionUsuario) => void;
  onAgregarRol: (payload: AgregarRolRequest) => void;
};

function nombreHospital(asignacion: AsignacionUsuario): string {
  return asignacion.hospitalNombre ?? 'Global';
}

function nombrePersona(
  persona: AsignacionUsuario['asignadoPor'] | null,
): string {
  return persona ? `${persona.nombre} ${persona.apellido}`.trim() : '—';
}

export function UsuarioRolesModal({
  isOpen,
  onOpenChange,
  usuario,
  isLoading = false,
  hospitales,
  hospitalActivoId,
  esSuperAdminGlobal = false,
  rolesPermitidos = ROLES_ASIGNABLES as unknown as RolAsignable[],
  especialidades = [],
  initialTab = 'roles',
  puedeGestionar = false,
  quittingId = null,
  isAdding = false,
  errores = {},
  errorMessage,
  onQuitarRol,
  onAgregarRol,
}: Props) {
  const [tab, setTab] = useState<'cuenta' | 'roles'>(initialTab);
  const [rol, setRol] = useState('');
  const [idHospital, setIdHospital] = useState(hospitalActivoId ?? '');
  const [numeroMatricula, setNumeroMatricula] = useState('');
  const [idEspecialidades, setIdEspecialidades] = useState<string[]>([]);

  if (!usuario && !isLoading) {
    return null;
  }

  const rolesDisponibles = rolesPermitidos;
  const requiereHospital = Boolean(rol) && !esRolGlobal(rol);
  const requiereMatricula = Boolean(rol) && esRolProfesional(rol);
  const activas =
    usuario?.asignaciones.filter(
      (asignacion) => asignacion.estado === 'activa',
    ) ?? [];

  function puedeRevocar(asignacion: AsignacionUsuario): boolean {
    if (!puedeGestionar) return false;
    if (asignacion.estado !== 'activa') return false;
    if (esSuperAdminGlobal) return true;
    // La jerarquía y la antigüedad las valida el backend; acá sólo se filtra
    // por alcance hospitalario para no ofrecer acciones imposibles.
    return asignacion.idHospital === hospitalActivoId;
  }

  function agregar() {
    if (!rol) return;
    const idHospitalFinal = esRolGlobal(rol)
      ? null
      : esSuperAdminGlobal
        ? idHospital
        : (hospitalActivoId ?? null);
    if (!esRolGlobal(rol) && !idHospitalFinal) return;
    if (requiereMatricula && !numeroMatricula.trim()) return;

    onAgregarRol({
      rol: rol as RolAsignable,
      idHospital: idHospitalFinal,
      ...(requiereMatricula ? { numeroMatricula: numeroMatricula.trim() } : {}),
      ...(rol === 'MEDICO' ? { idEspecialidades } : {}),
    });
    setRol('');
    setNumeroMatricula('');
    setIdEspecialidades([]);
  }

  function cambiarRol(valor: string) {
    setRol(valor);
    setNumeroMatricula('');
    setIdEspecialidades([]);
  }

  function alternarEspecialidad(id: string) {
    setIdEspecialidades((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  if (!usuario) {
    // La ficha se abre antes de que llegue el detalle: el modal muestra el
    // spinner en lugar de desaparecer y reaparecer.
    return (
      <Modal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title="Ficha de usuario"
        isLoading
        cancelLabel="Cerrar"
      >
        <div />
      </Modal>
    );
  }

  const columnas: DataTableColumn<AsignacionUsuario>[] = [
    {
      key: 'rol',
      header: 'Rol',
      sortValue: (asignacion) =>
        ETIQUETAS_ROL[asignacion.rolNombre as RolAsignable] ??
        asignacion.rolNombre,
      render: (asignacion) => (
        <span className="font-medium">
          {ETIQUETAS_ROL[asignacion.rolNombre as RolAsignable] ??
            asignacion.rolNombre}
        </span>
      ),
    },
    {
      key: 'hospital',
      header: 'Hospital / alcance',
      sortValue: (asignacion) => nombreHospital(asignacion),
      render: (asignacion) => (
        <span className="inline-flex items-center gap-1.5">
          {asignacion.idHospital ? (
            <Building2
              className="size-3.5 text-primary-dark/50"
              aria-hidden="true"
            />
          ) : (
            <Globe
              className="size-3.5 text-primary-dark/50"
              aria-hidden="true"
            />
          )}
          {nombreHospital(asignacion)}
        </span>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      sortValue: (asignacion) => (asignacion.estado === 'activa' ? 0 : 1),
      render: (asignacion) => (
        <Chip
          size="sm"
          color={asignacion.estado === 'activa' ? 'success' : 'default'}
        >
          {asignacion.estado === 'activa' ? 'Activa' : 'Revocada'}
        </Chip>
      ),
    },
    {
      key: 'fecha',
      header: 'Fecha',
      sortValue: (asignacion) =>
        asignacion.estado === 'activa'
          ? asignacion.fechaAlta
          : asignacion.fechaBaja,
      render: (asignacion) => (
        <span className="text-primary-dark/70">
          {asignacion.estado === 'activa'
            ? formatearFechaHora(asignacion.fechaAlta)
            : formatearFechaHora(asignacion.fechaBaja)}
        </span>
      ),
    },
    {
      key: 'administrador',
      header: 'Administrador',
      sortValue: (asignacion) =>
        asignacion.estado === 'activa'
          ? nombrePersona(asignacion.asignadoPor)
          : nombrePersona(asignacion.revocadoPor),
      render: (asignacion) => (
        <span className="text-primary-dark/70">
          {asignacion.estado === 'activa'
            ? nombrePersona(asignacion.asignadoPor)
            : nombrePersona(asignacion.revocadoPor)}
        </span>
      ),
    },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Ficha de usuario"
      description={`${usuario.nombre} ${usuario.apellido} · ${usuario.email ?? 'Sin email'}`}
      isLoading={isLoading}
      cancelLabel="Cerrar"
    >
      <div className="flex gap-1 rounded-lg bg-primary-lighter/50 p-1">
        <button
          type="button"
          onClick={() => setTab('cuenta')}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
            tab === 'cuenta'
              ? 'bg-pure-white text-darkest-primary shadow-sm'
              : 'text-primary-dark/60'
          }`}
        >
          Datos de cuenta
        </button>
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
            tab === 'roles'
              ? 'bg-pure-white text-darkest-primary shadow-sm'
              : 'text-primary-dark/60'
          }`}
        >
          Roles y autorizaciones
        </button>
      </div>

      {tab === 'cuenta' ? (
        <section className="mt-4 space-y-3 text-sm">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-primary-dark/60">Documento</dt>
              <dd className="font-medium">{usuario.numeroDocumento ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-primary-dark/60">Fecha de nacimiento</dt>
              <dd className="font-medium">
                {formatearFechaISO(usuario.fechaNacimiento)}
              </dd>
            </div>
            <div>
              <dt className="text-primary-dark/60">Teléfono</dt>
              <dd className="font-medium">{usuario.telefono ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-primary-dark/60">Domicilio</dt>
              <dd className="font-medium">{usuario.domicilio ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-primary-dark/60">Estado de cuenta</dt>
              <dd className="font-medium">
                <Chip
                  size="sm"
                  color={usuario.fechaBaja ? 'default' : 'success'}
                >
                  {usuario.fechaBaja ? 'Deshabilitada' : 'Activa'}
                </Chip>
              </dd>
            </div>
            <div>
              <dt className="text-primary-dark/60">Alta</dt>
              <dd className="font-medium">
                {formatearFechaHora(usuario.fechaAlta)}
              </dd>
            </div>
          </dl>
          <p className="rounded-lg border border-border bg-primary-lighter/30 p-3 text-primary-dark/70">
            Los datos personales y los roles de seguridad se administran por
            separado. Esta ficha no modifica matrículas, obras sociales ni
            perfiles asistenciales.
          </p>
        </section>
      ) : (
        <section className="mt-4 space-y-5">
          {usuario.fechaBaja ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              La cuenta está deshabilitada. Reactivala para volver a asignar
              roles.
            </p>
          ) : puedeGestionar ? (
            <div className="rounded-lg border border-border p-3">
              <div className="mb-2 flex items-center gap-2">
                <ShieldCheck
                  className="size-4 text-primary-dark/60"
                  aria-hidden="true"
                />
                <h4 className="text-sm font-semibold">Agregar autorización</h4>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  name="rol"
                  label="Rol"
                  value={rol}
                  onChange={cambiarRol}
                  placeholder="Seleccioná un rol"
                  options={rolesDisponibles.map((item) => ({
                    value: item,
                    label: ETIQUETAS_ROL[item],
                  }))}
                />
                {requiereHospital ? (
                  esSuperAdminGlobal ? (
                    <Select
                      name="idHospital"
                      label="Hospital"
                      value={idHospital}
                      onChange={setIdHospital}
                      placeholder="Seleccioná un hospital"
                      options={hospitales.map((hospital) => ({
                        value: hospital.id,
                        label: hospital.nombre,
                      }))}
                    />
                  ) : (
                    <div>
                      <p className="text-sm font-medium">Hospital</p>
                      <p className="mt-2 text-sm text-primary-dark/70">
                        {hospitales.find(
                          (hospital) => hospital.id === hospitalActivoId,
                        )?.nombre ?? 'Hospital de la vista activa'}
                      </p>
                    </div>
                  )
                ) : null}
                {requiereMatricula ? (
                  <FormField
                    name="numeroMatricula"
                    label="Número de matrícula"
                    isRequired
                    errorMessage={errores.numeroMatricula}
                  >
                    <Input
                      value={numeroMatricula}
                      onChange={(evento) =>
                        setNumeroMatricula(evento.target.value)
                      }
                    />
                  </FormField>
                ) : null}
                {rol === 'MEDICO' ? (
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">
                      Especialidades
                    </legend>
                    {especialidades.length === 0 ? (
                      <p className="text-sm text-primary-dark/60">
                        No hay especialidades en el catálogo.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-x-4 gap-y-2">
                        {especialidades.map((especialidad) => (
                          <label
                            key={especialidad.id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              checked={idEspecialidades.includes(
                                especialidad.id,
                              )}
                              onChange={() =>
                                alternarEspecialidad(especialidad.id)
                              }
                            />
                            {especialidad.nombre}
                          </label>
                        ))}
                      </div>
                    )}
                  </fieldset>
                ) : null}
              </div>
              {errores.rol ? (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {errores.rol}
                </p>
              ) : null}
              {errores.idHospital ? (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {errores.idHospital}
                </p>
              ) : null}
              <Button
                size="sm"
                variant="primary"
                className="mt-3"
                isDisabled={
                  !rol ||
                  isAdding ||
                  (requiereHospital &&
                    !(esSuperAdminGlobal ? idHospital : hospitalActivoId))
                }
                onPress={agregar}
              >
                <Plus className="size-4" aria-hidden="true" />
                {isAdding ? 'Agregando...' : 'Agregar rol'}
              </Button>
            </div>
          ) : null}

          {!usuario.fechaBaja && !puedeGestionar ? (
            <p className="rounded-lg border border-border bg-primary-lighter/30 p-3 text-sm text-primary-dark/70">
              Tenés acceso de solo lectura a las autorizaciones de esta cuenta.
            </p>
          ) : null}

          {errorMessage ? (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage}
            </p>
          ) : null}

          <div className="max-h-[45vh] overflow-auto rounded-lg border border-border">
            <DataTable<AsignacionUsuario>
              ariaLabel="Autorizaciones del usuario"
              columns={columnas}
              items={usuario.asignaciones}
              rowKey={(asignacion) => asignacion.id}
              isLoading={false}
              isError={false}
              isEmpty={usuario.asignaciones.length === 0}
              emptyMessage="Sin autorizaciones registradas."
              actions={{
                header: 'Acciones',
                render: (asignacion) => (
                  <ActionMenu
                    ariaLabel={`Acciones de ${asignacion.rolNombre}`}
                    items={
                      puedeRevocar(asignacion)
                        ? [
                            {
                              id: 'revocar',
                              label:
                                quittingId === asignacion.id
                                  ? 'Revocando...'
                                  : 'Revocar',
                              icon: <Trash2 className="size-4" />,
                              isDisabled: quittingId === asignacion.id,
                              variant: 'danger',
                              onAction: () => onQuitarRol(asignacion),
                            },
                          ]
                        : []
                    }
                  />
                ),
              }}
            />
          </div>
          <p className="text-xs text-primary-dark/50">
            {activas.length} autorización{activas.length === 1 ? '' : 'es'}{' '}
            activa{activas.length === 1 ? '' : 's'}.
          </p>
        </section>
      )}
    </Modal>
  );
}
