import { Button, Dropdown } from '@heroui/react';
import { Check, ChevronDown, Globe, LayoutGrid } from 'lucide-react';
import { useMemo } from 'react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { useVista } from '@/context';

type Props = {
  className?: string;
  /** Solo iconos (sin la etiqueta de rol · hospital). Lo usa el header cuando el
   *  sidebar está en modo iconos para no duplicar el ancho del selector. */
  compacto?: boolean;
};

type OpcionRol = { idRol: string; nombre: string };
type OpcionHospital = { idHospital: string | null; nombre: string };

/**
 * Selector de la vista activa en dos dropdowns enlazados: **Rol** y
 * **Hospital**. Recorren el mismo espacio de pares asignados de la sesión:
 * cambiar uno conserva el otro si el par sigue siendo una vista válida, y si no
 * salta al primer par válido del valor nuevo. Con un solo rol o un solo
 * hospital en la sesión ese dropdown no se monta; con una sola vista no se
 * monta nada (p. ej. un PACIENTE).
 */
export function VistaSelector({ className, compacto = false }: Props) {
  const { vistas, vistaActiva, cambiarVista } = useVista();

  const roles = useMemo<OpcionRol[]>(() => {
    const unicos = new Map<string, OpcionRol>();
    for (const vista of vistas) {
      if (!unicos.has(vista.idRol)) {
        unicos.set(vista.idRol, { idRol: vista.idRol, nombre: vista.nombre });
      }
    }
    return [...unicos.values()];
  }, [vistas]);

  const hospitales = useMemo<OpcionHospital[]>(() => {
    const unicos = new Map<string, OpcionHospital>();
    for (const vista of vistas) {
      const clave = vista.idHospital ?? 'global';
      if (!unicos.has(clave)) {
        unicos.set(clave, {
          idHospital: vista.idHospital,
          nombre: vista.hospitalNombre ?? 'Global',
        });
      }
    }
    return [...unicos.values()];
  }, [vistas]);

  // Con una sola vista no hay nada que elegir: el selector no se monta.
  if (!vistaActiva || vistas.length <= 1) {
    return null;
  }
  // Captura del valor ya acotado por el early return (las closures no ven el
  // narrowing de una variable capturada).
  const activa = vistaActiva;

  const mostrarRol = roles.length > 1;
  const mostrarHospital = hospitales.length > 1;
  const hospitalActivo = activa.hospitalNombre ?? 'Global';
  const envoltura = ['flex items-center gap-2', className]
    .filter(Boolean)
    .join(' ');

  function elegirRol(idRol: string) {
    const vista =
      vistas.find(
        (v) => v.idRol === idRol && v.idHospital === activa.idHospital,
      ) ?? vistas.find((v) => v.idRol === idRol);
    if (vista) {
      cambiarVista(vista.id);
    }
  }

  function elegirHospital(idHospital: string | null) {
    const vista =
      vistas.find(
        (v) => v.idRol === activa.idRol && v.idHospital === idHospital,
      ) ?? vistas.find((v) => v.idHospital === idHospital);
    if (vista) {
      cambiarVista(vista.id);
    }
  }

  return (
    <div className={envoltura}>
      {mostrarRol ? (
        <Dropdown>
          <Button
            variant="ghost"
            size="sm"
            className="w-auto gap-2 px-3 py-1.5"
          >
            {compacto ? (
              <>
                <LayoutGrid
                  className="size-4 shrink-0 text-primary-dark/70"
                  aria-hidden="true"
                />
                <span className="sr-only">Rol activo: {activa.nombre}</span>
              </>
            ) : (
              <span className="max-w-32 min-w-0 truncate text-left text-sm font-medium">
                {activa.nombre}
              </span>
            )}
            <ChevronDown
              className="shrink-0 text-primary-dark/60"
              aria-hidden="true"
            />
          </Button>
          <Dropdown.Popover className="min-w-48">
            <Dropdown.Menu
              onAction={(key) => elegirRol(String(key))}
              aria-label="Cambiar de rol"
            >
              {roles.map((rol) => (
                <Dropdown.Item
                  key={rol.idRol}
                  id={rol.idRol}
                  textValue={rol.nombre}
                >
                  <span className="flex-1 text-sm font-medium">
                    {rol.nombre}
                  </span>
                  {rol.idRol === activa.idRol ? (
                    <Check
                      className="size-4 shrink-0 text-primary-dark"
                      aria-hidden="true"
                    />
                  ) : null}
                </Dropdown.Item>
              ))}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      ) : null}

      {mostrarHospital ? (
        <Dropdown>
          <Button
            variant="ghost"
            size="sm"
            className="w-auto gap-2 px-3 py-1.5"
          >
            {activa.idHospital ? (
              <HospitalLogo
                idHospital={activa.idHospital}
                nombre={activa.hospitalNombre ?? ''}
                size="sm"
                fallback="iniciales"
              />
            ) : (
              <Globe
                className="size-4 shrink-0 text-primary-dark/70"
                aria-hidden="true"
              />
            )}
            {compacto ? (
              <span className="sr-only">Hospital: {hospitalActivo}</span>
            ) : (
              <span className="max-w-40 min-w-0 truncate text-left text-sm font-medium">
                {hospitalActivo}
              </span>
            )}
            <ChevronDown
              className="shrink-0 text-primary-dark/60"
              aria-hidden="true"
            />
          </Button>
          <Dropdown.Popover className="min-w-48">
            <Dropdown.Menu
              onAction={(key) =>
                elegirHospital(key === 'global' ? null : String(key))
              }
              aria-label="Cambiar de hospital"
            >
              {hospitales.map((hospital) => (
                <Dropdown.Item
                  key={hospital.idHospital ?? 'global'}
                  id={hospital.idHospital ?? 'global'}
                  textValue={hospital.nombre}
                >
                  <span className="flex-1 text-sm font-medium">
                    {hospital.nombre}
                  </span>
                  {hospital.idHospital === activa.idHospital ? (
                    <Check
                      className="size-4 shrink-0 text-primary-dark"
                      aria-hidden="true"
                    />
                  ) : null}
                </Dropdown.Item>
              ))}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      ) : null}
    </div>
  );
}
