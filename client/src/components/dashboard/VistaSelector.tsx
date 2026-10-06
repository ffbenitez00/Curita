import { Check, ChevronDown } from 'lucide-react';
import { Button, Dropdown } from '@heroui/react';
import { useVista } from '@/context';

type Props = {
  className?: string;
};

export function VistaSelector({ className }: Props) {
  const { vistas, vistaActiva, cambiarVista } = useVista();

  // Con una sola vista no hay nada que elegir: el selector no se monta.
  if (!vistaActiva || vistas.length <= 1) {
    return null;
  }

  const etiqueta = vistaActiva.hospitalNombre
    ? `${vistaActiva.nombre} · ${vistaActiva.hospitalNombre}`
    : vistaActiva.nombre;

  return (
    <Dropdown className={className}>
      <Button variant="ghost" size="sm" className="w-auto gap-2 px-3 py-1.5">
        <span className="flex-1 truncate text-left text-sm font-medium">
          {etiqueta}
        </span>
        <ChevronDown className="shrink-0 text-primary-dark/60" aria-hidden="true" />
      </Button>
      <Dropdown.Popover className="min-w-64">
        <Dropdown.Menu
          onAction={(key) => cambiarVista(String(key))}
          aria-label="Cambiar de vista"
        >
          {vistas.map((vista) => (
            <Dropdown.Item
              key={vista.id}
              id={vista.id}
              textValue={
                vista.hospitalNombre
                  ? `${vista.nombre} · ${vista.hospitalNombre}`
                  : vista.nombre
              }
            >
              <span className="flex w-full items-center gap-2">
                <span className="font-medium">{vista.nombre}</span>
                {vista.hospitalNombre ? (
                  <span className="truncate text-xs text-primary-dark/60">
                    {vista.hospitalNombre}
                  </span>
                ) : null}
                {vista.id === vistaActiva.id ? (
                  <Check
                    className="ml-auto shrink-0 text-primary-dark"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}