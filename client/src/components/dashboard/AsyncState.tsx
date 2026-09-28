import { Button, Spinner } from '@heroui/react';
import type { ReactNode } from 'react';

type Props = {
  isLoading: boolean;
  isError: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
  children: ReactNode;
};

export function AsyncState({
  isLoading,
  isError,
  isEmpty = false,
  emptyMessage = 'No hay información para mostrar.',
  errorMessage = 'No se pudo completar la operación.',
  onRetry,
  children,
}: Props) {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Cargando"
        className="flex min-h-40 items-center justify-center"
      >
        <Spinner />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-pure-white p-6 text-center"
      >
        <p className="text-sm text-red-600">{errorMessage}</p>
        {onRetry ? (
          <Button variant="secondary" size="sm" onPress={onRetry}>
            Reintentar
          </Button>
        ) : null}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="flex min-h-40 items-center justify-center rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
        {emptyMessage}
      </div>
    );
  }

  return <>{children}</>;
}
