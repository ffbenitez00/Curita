import { Description, Input, Label, TextField } from '@heroui/react';

import type { FieldErrors, PersonalData } from '@/types/auth';

type Props = {
  values: PersonalData;
  errors: FieldErrors<PersonalData>;
  onChange: (field: keyof PersonalData, value: string) => void;
  onDocumentoBlur?: () => void;
  isChecking?: boolean;
};

export function DocumentStep({
  values,
  errors,
  onChange,
  onDocumentoBlur,
  isChecking,
}: Props) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">¿Cuál es tu documento?</h2>
        <p className="mt-1 text-sm text-gray-500">
          Lo usamos para buscar tu ficha y evitar que cargues datos que ya
          tenemos.
        </p>
      </div>

      <TextField isRequired isInvalid={Boolean(errors.numeroDocumento)}>
        <Label>Número de documento</Label>
        <Input
          inputMode="numeric"
          maxLength={8}
          value={values.numeroDocumento}
          placeholder="30123456"
          onChange={(event) => onChange('numeroDocumento', event.target.value)}
          onBlur={onDocumentoBlur}
        />
        <Description>Sin puntos ni espacios, 8 dígitos.</Description>
        {errors.numeroDocumento ? (
          <p role="alert" className="text-sm text-danger">
            {errors.numeroDocumento}
          </p>
        ) : null}
      </TextField>

      {isChecking ? (
        <p role="status" className="text-sm text-gray-500">
          Buscando tu ficha…
        </p>
      ) : null}
    </div>
  );
}
