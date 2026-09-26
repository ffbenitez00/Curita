import {
  Description,
  InputGroup,
  Label,
  TextField,
  ToggleButton,
} from '@heroui/react';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type CSSProperties } from 'react';

const TRANSPARENT_TOGGLE_STYLE = {
  '--toggle-button-bg-selected': 'transparent',
  '--toggle-button-bg-selected-hover': 'var(--default)',
  '--toggle-button-bg-selected-pressed': 'var(--default)',
  '--toggle-button-fg-selected': 'var(--default-foreground)',
} as CSSProperties;

type Props = {
  label: string;
  value: string;
  error?: string;
  description?: string;
  onChange: (value: string) => void;
};

export function PasswordField({
  label,
  value,
  error,
  description,
  onChange,
}: Props) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField isRequired isInvalid={Boolean(error)}>
      <Label>{label}</Label>
      <InputGroup fullWidth>
        <InputGroup.Input
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <InputGroup.Suffix>
          <ToggleButton
            isIconOnly
            size="sm"
            variant="ghost"
            isSelected={isVisible}
            aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            style={TRANSPARENT_TOGGLE_STYLE}
            onChange={setIsVisible}
          >
            {isVisible ? (
              <EyeOff aria-hidden="true" />
            ) : (
              <Eye aria-hidden="true" />
            )}
          </ToggleButton>
        </InputGroup.Suffix>
      </InputGroup>
      {description ? <Description>{description}</Description> : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </TextField>
  );
}
