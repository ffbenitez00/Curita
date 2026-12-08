import { Button, Dropdown } from '@heroui/react';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

type Option = {
  value: string;
  label: string;
  disabled?: boolean;
};

type Props = {
  name: string;
  label: string;
  options: Option[];
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isDisabled?: boolean;
  errorMessage?: string;
  className?: string;
  /** Contenido opcional dentro del selector, antes del valor elegido. */
  startContent?: ReactNode;
};

export function Select({
  name,
  label,
  options,
  value,
  onChange,
  placeholder = 'Seleccioná una opción',
  isDisabled = false,
  errorMessage,
  className,
  startContent,
}: Props) {
  const selectedOption = options.find((o) => o.value === value);
  const hasError = Boolean(errorMessage);
  const labelId = `${name}-label`;

  return (
    <div className={className}>
      <label id={labelId} className="mb-1 block text-sm font-medium">
        {label}
      </label>

      {/* Un solo control: el trigger y el menu. La opcion que restablece el
          valor la pasa quien usa el componente, como cualquier otra opcion
          (con value: ''), asi no hace falta un segundo boton superpuesto. */}
      <Dropdown>
        <Button
          variant={hasError ? 'outline' : 'secondary'}
          aria-labelledby={labelId}
          className={`w-full justify-start gap-2 ${
            hasError
              ? 'border-red-300 bg-red-50 focus:border-red-500 focus:ring-red-200'
              : isDisabled
                ? 'cursor-not-allowed bg-gray-100'
                : ''
          }`}
          isDisabled={isDisabled}
        >
          {startContent ? (
            <span className="shrink-0">{startContent}</span>
          ) : null}
          <span
            className={`flex-1 truncate text-left ${value ? '' : 'text-primary-dark/40'}`}
          >
            {selectedOption?.label ?? placeholder}
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-primary-dark/60"
            aria-hidden="true"
          />
        </Button>
        <Dropdown.Popover className="min-w-(--trigger-anchor-width)">
          {/* Los Item van como hijos directos del Menu: RAC los convierte en
              nodos de coleccion, y cualquier envoltorio los descarta. */}
          <Dropdown.Menu
            className="max-h-64 overflow-y-auto"
            aria-label={label}
            onAction={(key) => {
              if (typeof key !== 'string' || key === 'close') {
                return;
              }
              onChange(key);
            }}
          >
            {options
              .filter((opt) => !opt.disabled)
              .map((opt) => (
                <Dropdown.Item
                  key={opt.value}
                  id={opt.value}
                  textValue={opt.label}
                  isDisabled={opt.disabled}
                >
                  {opt.label}
                </Dropdown.Item>
              ))}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>

      {hasError ? (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
