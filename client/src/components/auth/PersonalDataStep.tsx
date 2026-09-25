import {
  Description,
  Input,
  Label,
  Radio,
  RadioGroup,
  TextField,
} from '@heroui/react';

import type { FieldErrors, PersonalData, Sexo } from '@/types/auth';

const SEXOS: Sexo[] = ['Masculino', 'Femenino', 'Otro'];

type Props = {
  values: PersonalData;
  errors: FieldErrors<PersonalData>;
  onChange: (field: keyof PersonalData, value: string) => void;
};

function ErrorText({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  );
}

export function PersonalDataStep({ values, errors, onChange }: Props) {
  return (
    <div className="space-y-4">
      <TextField isRequired isInvalid={Boolean(errors.nombre)}>
        <Label>Nombre</Label>
        <Input
          value={values.nombre}
          placeholder="Tu nombre"
          onChange={(event) => onChange('nombre', event.target.value)}
        />
        <ErrorText message={errors.nombre} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.apellido)}>
        <Label>Apellido</Label>
        <Input
          value={values.apellido}
          placeholder="Tu apellido"
          onChange={(event) => onChange('apellido', event.target.value)}
        />
        <ErrorText message={errors.apellido} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.numeroDocumento)}>
        <Label>Número de documento</Label>
        <Input
          inputMode="numeric"
          maxLength={8}
          value={values.numeroDocumento}
          placeholder="30123456"
          onChange={(event) => onChange('numeroDocumento', event.target.value)}
        />
        <Description>Sin puntos ni espacios, 8 dígitos.</Description>
        <ErrorText message={errors.numeroDocumento} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.fechaNacimiento)}>
        <Label>Fecha de nacimiento</Label>
        <Input
          type="date"
          value={values.fechaNacimiento}
          onChange={(event) => onChange('fechaNacimiento', event.target.value)}
        />
        <ErrorText message={errors.fechaNacimiento} />
      </TextField>

      <RadioGroup
        isRequired
        isInvalid={Boolean(errors.sexo)}
        value={values.sexo}
        className="flex flex-col gap-2"
        onChange={(value) => onChange('sexo', String(value))}
      >
        <Label>Sexo</Label>
        <div className="flex gap-4">
          {SEXOS.map((sexo) => (
            <Radio key={sexo} value={sexo}>
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Content>{sexo}</Radio.Content>
            </Radio>
          ))}
        </div>
        <ErrorText message={errors.sexo} />
      </RadioGroup>

      <TextField isRequired isInvalid={Boolean(errors.telefono)}>
        <Label>Teléfono</Label>
        <Input
          value={values.telefono}
          placeholder="+54 11 5555 1234"
          onChange={(event) => onChange('telefono', event.target.value)}
        />
        <ErrorText message={errors.telefono} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.domicilio)}>
        <Label>Domicilio</Label>
        <Input
          value={values.domicilio}
          placeholder="Av. Siempre Viva 742"
          onChange={(event) => onChange('domicilio', event.target.value)}
        />
        <ErrorText message={errors.domicilio} />
      </TextField>
    </div>
  );
}
