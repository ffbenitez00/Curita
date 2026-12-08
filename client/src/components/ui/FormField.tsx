import { Description, Label, TextField } from '@heroui/react';
import type { ReactNode } from 'react';

type Props = {
  name: string;
  label: string;
  children: ReactNode;
  description?: string;
  isRequired?: boolean;
  /** Mensaje de error. Se renderiza debajo del campo. */
  errorMessage?: string;
  className?: string;
};

export function FormField({
  name,
  label,
  children,
  description,
  isRequired,
  errorMessage,
  className,
}: Props) {
  return (
    <TextField name={name} isRequired={isRequired} className={className}>
      <Label>{label}</Label>
      {children}
      {description ? <Description>{description}</Description> : null}
      {errorMessage ? (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {errorMessage}
        </p>
      ) : null}
    </TextField>
  );
}
