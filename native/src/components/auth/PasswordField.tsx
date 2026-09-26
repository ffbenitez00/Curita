import { Description, FieldError, InputGroup, Label, TextField } from 'heroui-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

type Props = {
  label: string;
  value: string;
  error?: string;
  description?: string;
  onChange: (value: string) => void;
};

export function PasswordField({ label, value, error, description, onChange }: Props) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField isRequired isInvalid={Boolean(error)}>
      <Label>{label}</Label>
      <InputGroup>
        <InputGroup.Input
          value={value}
          secureTextEntry={!isVisible}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={onChange}
        />
        <InputGroup.Suffix>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            hitSlop={12}
            onPress={() => setIsVisible((current) => !current)}
          >
            <Text className="text-sm font-semibold text-primary-dark">
              {isVisible ? 'Ocultar' : 'Mostrar'}
            </Text>
          </Pressable>
        </InputGroup.Suffix>
      </InputGroup>
      {description ? <Description>{description}</Description> : null}
      <FieldError isInvalid={Boolean(error)}>{error}</FieldError>
    </TextField>
  );
}
