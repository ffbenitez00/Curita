import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { AccessDataStep } from '@/components/auth/AccessDataStep';
import { ConfirmationStep } from '@/components/auth/ConfirmationStep';
import { PersonalDataStep } from '@/components/auth/PersonalDataStep';
import type { AccessData, FieldErrors, PersonalData } from '@/types/auth';

const meta = {
  title: 'Auth/Pasos de registro',
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const personalInicial: PersonalData = {
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: '30123456',
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino',
  telefono: '+54 11 5555 1234',
  domicilio: 'Av. Siempre Viva 742',
};

const accessInicial: AccessData = {
  email: 'ana@example.com',
  password: 'secreto123',
  passwordConfirmation: 'secreto123',
};

export const DatosPersonales: Story = {
  name: 'Datos personales',
  render: () => {
    const [values, setValues] = useState(personalInicial);
    return (
      <div className="w-96">
        <PersonalDataStep
          values={values}
          errors={{}}
          onChange={(field, value) =>
            setValues((previous) => ({ ...previous, [field]: value }))
          }
        />
      </div>
    );
  },
};

export const DatosPersonalesConErrores: Story = {
  name: 'Datos personales con errores',
  render: () => {
    const [values, setValues] = useState<PersonalData>({
      ...personalInicial,
      nombre: '',
      numeroDocumento: '30A12',
    });
    const errors: FieldErrors<PersonalData> = {
      nombre: 'Ingresá tu nombre.',
      numeroDocumento: 'El número de documento debe contener solo dígitos.',
    };
    return (
      <div className="w-96">
        <PersonalDataStep
          values={values}
          errors={errors}
          onChange={(field, value) =>
            setValues((previous) => ({ ...previous, [field]: value }))
          }
        />
      </div>
    );
  },
};

export const DatosDeAcceso: Story = {
  name: 'Datos de acceso',
  render: () => {
    const [values, setValues] = useState(accessInicial);
    return (
      <div className="w-96">
        <AccessDataStep
          values={values}
          errors={{}}
          onChange={(field, value) =>
            setValues((previous) => ({ ...previous, [field]: value }))
          }
        />
      </div>
    );
  },
};

export const Confirmacion: Story = {
  name: 'Confirmación',
  render: () => (
    <div className="w-96">
      <ConfirmationStep
        personal={personalInicial}
        access={accessInicial}
        isSubmitting={false}
        onBack={() => {}}
        onConfirm={() => {}}
      />
    </div>
  ),
};

export const ConfirmacionEnviando: Story = {
  name: 'Confirmación enviando',
  render: () => (
    <div className="w-96">
      <ConfirmationStep
        personal={personalInicial}
        access={accessInicial}
        isSubmitting
        onBack={() => {}}
        onConfirm={() => {}}
      />
    </div>
  ),
};
