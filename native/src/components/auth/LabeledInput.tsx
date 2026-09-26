import { Description, FieldError, Input, Label, TextField } from 'heroui-native';
import type { KeyboardTypeOptions } from 'react-native';

type Props = {
  label: string;
  value: string;
  error?: string;
  description?: string;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  maxLength?: number;
  onChange: (value: string) => void;
};

export function LabeledInput({
  label,
  value,
  error,
  description,
  placeholder,
  keyboardType,
  autoCapitalize,
  autoCorrect,
  maxLength,
  onChange,
}: Props) {
  return (
    <TextField isRequired isInvalid={Boolean(error)}>
      <Label>{label}</Label>
      <Input
        value={value}
        placeholder={placeholder}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        onChangeText={onChange}
      />
      {description ? <Description>{description}</Description> : null}
      <FieldError isInvalid={Boolean(error)}>{error}</FieldError>
    </TextField>
  );
}
