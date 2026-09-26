import { FieldError, Label, RadioGroup, TextField } from 'heroui-native';
import { View } from 'react-native';

import { DateField } from '@/components/auth/DateField';
import { LabeledInput } from '@/components/auth/LabeledInput';
import type { FieldErrors, PersonalData, Sexo } from '@/types/auth';

const SEXOS: Sexo[] = ['Masculino', 'Femenino', 'Otro'];

type Props = {
  values: PersonalData;
  errors: FieldErrors<PersonalData>;
  onChange: (field: keyof PersonalData, value: string) => void;
};

export function PersonalDataStep({ values, errors, onChange }: Props) {
  return (
    <View className="gap-4">
      <LabeledInput
        label="Nombre"
        value={values.nombre}
        placeholder="Tu nombre"
        error={errors.nombre}
        autoCapitalize="words"
        onChange={(value) => onChange('nombre', value)}
      />

      <LabeledInput
        label="Apellido"
        value={values.apellido}
        placeholder="Tu apellido"
        error={errors.apellido}
        autoCapitalize="words"
        onChange={(value) => onChange('apellido', value)}
      />

      <LabeledInput
        label="Número de documento"
        value={values.numeroDocumento}
        placeholder="30123456"
        error={errors.numeroDocumento}
        description="Sin puntos ni espacios, 8 dígitos."
        keyboardType="number-pad"
        maxLength={8}
        onChange={(value) => onChange('numeroDocumento', value)}
      />

      <DateField
        label="Fecha de nacimiento"
        value={values.fechaNacimiento}
        error={errors.fechaNacimiento}
        onChange={(value) => onChange('fechaNacimiento', value)}
      />

      <TextField isRequired isInvalid={Boolean(errors.sexo)}>
        <Label>Sexo</Label>
        <RadioGroup
          value={values.sexo || undefined}
          isInvalid={Boolean(errors.sexo)}
          className="flex-row gap-4"
          onValueChange={(value) => onChange('sexo', value)}
        >
          {SEXOS.map((sexo) => (
            <RadioGroup.Item key={sexo} value={sexo}>
              {sexo}
            </RadioGroup.Item>
          ))}
        </RadioGroup>
        <FieldError isInvalid={Boolean(errors.sexo)}>{errors.sexo}</FieldError>
      </TextField>

      <LabeledInput
        label="Teléfono"
        value={values.telefono}
        placeholder="+54 11 5555 1234"
        error={errors.telefono}
        keyboardType="phone-pad"
        onChange={(value) => onChange('telefono', value)}
      />

      <LabeledInput
        label="Domicilio"
        value={values.domicilio}
        placeholder="Av. Siempre Viva 742"
        error={errors.domicilio}
        onChange={(value) => onChange('domicilio', value)}
      />
    </View>
  );
}
