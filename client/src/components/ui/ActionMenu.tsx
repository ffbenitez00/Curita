import { Button, Dropdown, Label } from '@heroui/react';
import { Ellipsis } from 'lucide-react';
import type { ReactNode } from 'react';

export type ActionMenuItem = {
  id: string;
  label: string;
  onAction: () => void;
  icon?: ReactNode;
  isDisabled?: boolean;
  variant?: 'danger';
};

type Props = {
  items: ActionMenuItem[];
  /** Etiqueta accesible del botón y del menú, p. ej. "Acciones de Lagos, Martín". */
  ariaLabel?: string;
};

/**
 * Menú vertical de acciones por fila. Se usa como primera columna de las
 * tablas para no repetir botones a lo ancho y dejar la acción destructiva al
 * final, con estilo de peligro.
 */
export function ActionMenu({ items, ariaLabel = 'Acciones' }: Props) {
  if (items.length === 0) {
    return <span className="text-primary-dark/40">—</span>;
  }

  return (
    <Dropdown>
      <Button isIconOnly variant="ghost" size="sm" aria-label={ariaLabel}>
        <Ellipsis className="size-4" aria-hidden="true" />
      </Button>
      <Dropdown.Popover className="min-w-44">
        <Dropdown.Menu
          aria-label={ariaLabel}
          onAction={(key) => {
            if (typeof key !== 'string') return;
            items.find((item) => item.id === key)?.onAction();
          }}
        >
          {items.map((item) => (
            <Dropdown.Item
              key={item.id}
              id={item.id}
              textValue={item.label}
              isDisabled={item.isDisabled}
              variant={item.variant}
            >
              {item.icon ? (
                <span className="shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
              <Label>{item.label}</Label>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
