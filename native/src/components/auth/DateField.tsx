import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { FieldError, Input, Label, TextField } from 'heroui-native';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type Props = {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
};

function toIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIso(value: string): Date | null {
  if (!DATE_PATTERN.test(value)) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDisplay(value: string): string {
  if (!DATE_PATTERN.test(value)) {
    return '';
  }
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

export function DateField({ label, value, error, onChange }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const selected = parseIso(value) ?? new Date(1990, 0, 1);
  const maximumDate = new Date();

  function openPicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: selected,
        mode: 'date',
        maximumDate,
        onChange: (event, date) => {
          if (event.type === 'set' && date) {
            onChange(toIso(date));
          }
        },
      });
      return;
    }
    setIsOpen((current) => !current);
  }

  return (
    <TextField isRequired isInvalid={Boolean(error)}>
      <Label>{label}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Seleccionar fecha de nacimiento"
        onPress={openPicker}
      >
        <View style={{ pointerEvents: 'none' }}>
          <Input editable={false} value={formatDisplay(value)} placeholder="Seleccioná una fecha" />
        </View>
      </Pressable>
      {Platform.OS === 'ios' && isOpen ? (
        <View className="gap-2 rounded-xl bg-default p-3">
          <DateTimePicker
            value={selected}
            mode="date"
            display="spinner"
            maximumDate={maximumDate}
            onChange={(_event, date) => {
              if (date) {
                onChange(toIso(date));
              }
            }}
          />
          <Pressable
            accessibilityRole="button"
            className="self-end px-2 py-1"
            onPress={() => setIsOpen(false)}
          >
            <Text className="text-sm font-semibold text-primary-dark">Listo</Text>
          </Pressable>
        </View>
      ) : null}
      <FieldError isInvalid={Boolean(error)}>{error}</FieldError>
    </TextField>
  );
}
