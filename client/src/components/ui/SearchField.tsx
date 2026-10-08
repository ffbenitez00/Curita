import { Button, Input } from '@heroui/react';
import { Search, X } from 'lucide-react';
import type { ChangeEvent, KeyboardEvent } from 'react';

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSearch?: (value: string) => void;
  placeholder?: string;
  isLoading?: boolean;
  className?: string;
};

export function SearchField({
  value,
  onChange,
  onSearch,
  placeholder = 'Buscar por nombre o email...',
  isLoading = false,
  className,
}: Props) {
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && onSearch) {
      onSearch(value);
    }
  };

  const handleClear = () => {
    onChange('');
    if (onSearch) {
      onSearch('');
    }
  };

  return (
    <div className={`relative ${className ?? ''}`}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-primary-dark/40"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          onChange(e.target.value)
        }
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="pr-10 pl-10"
        disabled={isLoading}
        aria-label={placeholder}
      />
      {value && (
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-primary-dark/40 hover:text-primary-dark"
          onPress={handleClear}
          aria-label="Limpiar búsqueda"
        >
          <X className="size-3.5" />
        </Button>
      )}
      {isLoading && (
        <div
          className="absolute top-1/2 right-10 -translate-y-1/2"
          aria-hidden="true"
        >
          <svg
            className="size-4 animate-spin text-primary-dark/40"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
