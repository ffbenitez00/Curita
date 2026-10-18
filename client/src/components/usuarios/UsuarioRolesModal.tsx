import { Button, Chip, Input } from '@heroui/react';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import {
  ETIQUETAS_ROL,
  ROLES_ASIGNABLES,
  esRolProfesional,
  type RolAsignable,
  type UsuarioDetalle,
} from '@/types/usuario';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  usuario: UsuarioDetalle | null;
  isLoading?: boolean;
  /** Rol pendiente de quitar, con la accion en curso. */
  quittingRol?: string | null;
  isAdding?: boolean;
  errores?: Record<string, string>;
  onQuitarRol: (rol: string) => void;
  onAgregarRol: (payload: {
    rol: RolAsignable;
    numeroMatricula?: string;
  }) => void;
};

export function UsuarioRolesModal({
  isOpen,
  onOpenChange,
  usuario,
  isLoading = false,
  quittingRol = null,
  isAdding = false,
  errores = {},
  onQuitarRol,
  onAgregarRol,
}: Props) {
  const [rol, setRol] = useState('');
  const [matricula, setMatricula] = useState('');

  if (!usuario) {
    return null;
  }

  const seleccionados = new Set(usuario.roles.map((item) => item.rolNombre));
  const disponibles = ROLES_ASIGNABLES.filter(
    (item) => !seleccionados.has(item),
  );
  const requiereMatricula = esRolProfesional(rol);

  function agregar() {
    if (!rol) return;
    onAgregarRol({
      rol: rol as RolAsignable,
      numeroMatricula: matricula.trim() || undefined,
    });
    setRol('');
    setMatricula('');
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Roles del usuario"
      description={`${usuario.nombre} ${usuario.apellido}`}
      isLoading={isLoading}
      cancelLabel="Cerrar"
    >
      <div className="max-h-[60vh] space-y-6 overflow-y-auto pr-1">
        <section>
          <h4 className="text-sm font-medium">Roles asignados</h4>
          {usuario.roles.length === 0 ? (
            <p className="mt-2 text-sm text-primary-dark/60">
              Este usuario no tiene roles en el hospital.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {usuario.roles.map((item) => (
                <li
                  key={`${item.idRol}-${item.idHospital ?? 'global'}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <Chip size="sm">
                      {ETIQUETAS_ROL[item.rolNombre as RolAsignable] ??
                        item.rolNombre}
                    </Chip>
                    <span className="text-xs text-primary-dark/60">
                      {item.idHospital ? 'Del hospital' : 'Global'}
                    </span>
                  </div>
                  <Button
                    variant="danger-soft"
                    size="sm"
                    isDisabled={quittingRol === item.rolNombre}
                    onPress={() => onQuitarRol(item.rolNombre)}
                    aria-label={`Quitar el rol ${item.rolNombre}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Quitar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3 border-t border-border pt-4">
          <h4 className="text-sm font-medium">Agregar rol</h4>
          {disponibles.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              Ya tiene todos los roles asignables.
            </p>
          ) : (
            <>
              <Select
                name="rol"
                label="Rol"
                value={rol}
                onChange={(valor) => {
                  setRol(valor);
                  setMatricula('');
                }}
                placeholder="Elegí un rol"
                errorMessage={errores.rol}
                options={disponibles.map((item) => ({
                  value: item,
                  label: ETIQUETAS_ROL[item],
                }))}
              />

              {requiereMatricula ? (
                <FormField
                  name="numeroMatricula"
                  label="Número de matrícula"
                  isRequired
                  errorMessage={errores.numeroMatricula}
                >
                  <Input
                    value={matricula}
                    onChange={(evento) => setMatricula(evento.target.value)}
                  />
                </FormField>
              ) : null}

              <Button
                variant="primary"
                className="w-auto"
                isDisabled={!rol}
                onPress={agregar}
              >
                <Plus className="size-4" aria-hidden="true" />
                {isAdding ? 'Agregando…' : 'Agregar rol'}
              </Button>
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}
