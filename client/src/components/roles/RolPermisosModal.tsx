import { Button, Chip } from '@heroui/react';
import { Check, Minus, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import {
  agruparPorModulo,
  etiquetaDePermiso,
  etiquetaDeRol,
  type Permiso,
  type RolConPermisos,
} from '@/types/permiso';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  rol: RolConPermisos | null;
  permisos: Permiso[];
  /** `false` para el HOSPITAL_ADMIN: puede ver la matriz pero no tocarla. */
  puedeEditar: boolean;
  isSaving?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onGuardar: (idsPermiso: string[]) => void;
};

type DialogProps = Omit<Props, 'rol' | 'isOpen'> & { rol: RolConPermisos };

/**
 * El borrador se reinicia en cada apertura. Se logra con `key={rol.id}` en el
 * padre: React remonta el dialogo y el `useState` arranca de la matriz real,
 * sin un `useEffect` que resetee estado y provoque un segundo render.
 */
export function RolPermisosModal({
  isOpen,
  onOpenChange,
  rol,
  ...resto
}: Props) {
  if (!isOpen || !rol) {
    return null;
  }

  return (
    <RolPermisosDialog
      key={rol.id}
      rol={rol}
      onOpenChange={onOpenChange}
      {...resto}
    />
  );
}

function RolPermisosDialog({
  rol,
  permisos,
  puedeEditar,
  isSaving = false,
  isError = false,
  errorMessage,
  onOpenChange,
  onGuardar,
}: DialogProps) {
  const [busqueda, setBusqueda] = useState('');
  // El borrador trabaja con **ids**: `PUT /roles/:id/permisos` los espera. El
  // rol trae los permisos por nombre (es lo que muestra `GET /auth/me`), asi
  // que el nombre se resuelve contra el catalogo para arrancar el set.
  const inicial = useMemo(() => {
    const nombres = new Set(rol.permisos);
    return permisos
      .filter((permiso) => nombres.has(permiso.nombre))
      .map((permiso) => permiso.id);
  }, [rol.permisos, permisos]);
  /**
   * El borrador guarda la **diferencia** respecto de `inicial` y no la
   * seleccion directa: cada id del set esta invertido respecto de la base.
   * La seleccion sale derivada, asi que si los datos frescos llegan con el
   * dialogo abierto (cache vieja o refetch al abrir), `inicial` cambia y los
   * checkboxes se recalculan solos sin pisar lo que el usuario ya tildo.
   */
  const [invertidos, setInvertidos] = useState<Set<string>>(() => new Set());

  const seleccionados = useMemo(() => {
    const siguiente = new Set(inicial);
    for (const id of invertidos) {
      if (siguiente.has(id)) {
        siguiente.delete(id);
      } else {
        siguiente.add(id);
      }
    }
    return siguiente;
  }, [inicial, invertidos]);

  const modulos = useMemo(() => {
    const todos = agruparPorModulo(permisos);
    const term = busqueda.trim().toLowerCase();
    if (!term) {
      return todos;
    }
    return todos
      .map((modulo) => ({
        ...modulo,
        permisos: modulo.permisos.filter(
          (permiso) =>
            permiso.nombre.toLowerCase().includes(term) ||
            (permiso.descripcion ?? '').toLowerCase().includes(term),
        ),
      }))
      .filter((modulo) => modulo.permisos.length > 0);
  }, [permisos, busqueda]);

  const original = useMemo(() => new Set(inicial), [inicial]);
  const hayCambios =
    seleccionados.size !== original.size ||
    [...seleccionados].some((id) => !original.has(id));

  function alternar(id: string) {
    if (!puedeEditar) return;
    // Invertir respecto de la base siempre deja la seleccion opuesta a la
    // actual, venga esta de `inicial` o de toggles anteriores.
    setInvertidos((previo) => {
      const siguiente = new Set(previo);
      if (siguiente.has(id)) {
        siguiente.delete(id);
      } else {
        siguiente.add(id);
      }
      return siguiente;
    });
  }

  function alternarModulo(ids: string[]) {
    if (!puedeEditar) return;
    // Si todos estan puestos se quitan; si no, se marcan todos.
    const marcar = !ids.every((id) => seleccionados.has(id));
    const base = new Set(inicial);
    setInvertidos((previo) => {
      const siguiente = new Set(previo);
      for (const id of ids) {
        // Invertir solo si la base no coincide con lo deseado.
        if (base.has(id) !== marcar) {
          siguiente.add(id);
        } else {
          siguiente.delete(id);
        }
      }
      return siguiente;
    });
  }

  const vacios = permisos.length === 0;

  return (
    <Modal
      isOpen
      onOpenChange={onOpenChange}
      title={`Permisos de ${etiquetaDeRol(rol.nombre)}`}
      description={
        puedeEditar
          ? 'Tocá los permisos que querés que tenga el rol y guardá los cambios.'
          : 'Los permisos son globales del sistema: solo el administrador global puede cambiarlos.'
      }
      isLoading={isSaving}
      isError={isError}
      errorMessage={errorMessage}
      onConfirm={
        puedeEditar && hayCambios
          ? () => onGuardar([...seleccionados])
          : undefined
      }
      confirmLabel="Guardar"
      cancelLabel="Cerrar"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-primary-dark/60">
            {seleccionados.size} de {permisos.length} permisos
          </p>
          <SearchField
            placeholder="Buscar permiso"
            value={busqueda}
            onChange={setBusqueda}
            className="shrink-0"
            // className="max-w-56 shrink-0"
          />
        </div>

        {vacios ? (
          <p className="py-8 text-center text-sm text-primary-dark/60">
            No hay permisos cargados. Ejecutá el seed para sembrar el catálogo.
          </p>
        ) : modulos.length === 0 ? (
          <p className="py-8 text-center text-sm text-primary-dark/60">
            Ningún permiso coincide con «{busqueda}».
          </p>
        ) : (
          <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-2">
            {modulos.map((modulo) => {
              const ids = modulo.permisos.map((permiso) => permiso.id);
              const puestos = ids.filter((id) => seleccionados.has(id)).length;
              const completo = puestos === ids.length;

              return (
                <section key={modulo.clave}>
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-medium">{modulo.etiqueta}</h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      isDisabled={!puedeEditar}
                      onPress={() => alternarModulo(ids)}
                      aria-label={`${
                        completo ? 'Quitar todos' : 'Marcar todos'
                      } los permisos de ${modulo.etiqueta}`}
                    >
                      {completo ? (
                        <Minus className="size-4" aria-hidden="true" />
                      ) : (
                        <Plus className="size-4" aria-hidden="true" />
                      )}
                      {completo ? 'Quitar todos' : 'Marcar todos'}
                    </Button>
                  </div>

                  <ul className="mt-2 space-y-1">
                    {modulo.permisos.map((permiso) => {
                      const activo = seleccionados.has(permiso.id);
                      return (
                        <li key={permiso.id}>
                          <button
                            type="button"
                            aria-pressed={activo}
                            disabled={!puedeEditar}
                            onClick={() => alternar(permiso.id)}
                            className="flex w-full items-start gap-3 rounded-lg border border-border px-3 py-2 text-left transition hover:bg-pure-white disabled:cursor-default disabled:hover:bg-transparent"
                          >
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border ${
                                activo
                                  ? 'border-border bg-pure-white'
                                  : 'border-primary bg-primary text-pure-white'
                              }`}
                            >
                              {activo ? <Check className="size-3" /> : null}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium">
                                {etiquetaDePermiso(permiso.nombre)}
                              </span>
                              <span className="block truncate font-mono text-xs text-primary-dark/60">
                                {permiso.nombre}
                              </span>
                              {permiso.descripcion ? (
                                <span className="block text-xs text-primary-dark/60">
                                  {permiso.descripcion}
                                </span>
                              ) : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        {!puedeEditar ? (
          <p className="rounded-lg border border-border bg-pale-grey p-3 text-xs text-primary-dark/70">
            <Chip size="sm" variant="soft" className="mr-2">
              Solo lectura
            </Chip>
            Tu hospital administra sus usuarios, pero la matriz de permisos es
            del sistema.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
