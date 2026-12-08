import { Button, Card, Input } from '@heroui/react';
import { useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import type { ActualizarPerfilRequest, Session } from '@/types/auth';

type Values = {
  email: string;
  telefono: string;
  obraSocial: string;
  passwordActual: string;
};

type Props = {
  /** Datos ya presentes en la sesión. Los no editables se muestran como placeholder. */
  persona: Session['persona'];
  isSubmitting?: boolean;
  /** Errores del server mapeados por campo. */
  errores?: Record<string, string>;
  /** Debe resolver cuando el server confirma; si rechaza, el formulario sigue abierto. */
  onSubmit: (payload: ActualizarPerfilRequest) => Promise<unknown> | void;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ETIQUETA_MATRICULA: Record<
  Session['persona']['matriculas'][number]['subtipo'],
  string
> = {
  medico: 'Matrícula de médico',
  enfermero: 'Matrícula de enfermero',
  farmaceuta: 'Matrícula de farmacéutico',
};

const VALORES_VACIOS: Values = {
  email: '',
  telefono: '',
  obraSocial: '',
  passwordActual: '',
};

/** Campo de solo lectura: el valor actual se ve como placeholder, nunca se envía. */
function CampoNoEditable({
  name,
  label,
  valor,
}: {
  name: string;
  label: string;
  valor: string | null | undefined;
}) {
  return (
    <FormField name={name} label={label}>
      <Input
        disabled
        value=""
        placeholder={valor && valor.trim() ? valor : 'Sin datos'}
      />
    </FormField>
  );
}

export function PerfilForm({
  persona,
  isSubmitting = false,
  errores = {},
  onSubmit,
}: Props) {
  const [editando, setEditando] = useState(false);
  const [values, setValues] = useState<Values>(VALORES_VACIOS);
  const [locales, setLocales] = useState<Record<string, string>>({});

  const error = (campo: string): string | undefined =>
    locales[campo] ?? errores[campo];

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setLocales((prev) => {
      if (!prev[campo]) return prev;
      const siguiente = { ...prev };
      delete siguiente[campo];
      return siguiente;
    });
  };

  function cancelar() {
    setValues(VALORES_VACIOS);
    setLocales({});
    setEditando(false);
  }

  function validar(): Record<string, string> {
    const found: Record<string, string> = {};
    const email = values.email.trim();

    if (!values.passwordActual) {
      found.passwordActual = 'Ingresá tu contraseña actual.';
    }
    if (email && !EMAIL_RE.test(email)) {
      found.email = 'Email inválido.';
    }
    if (values.telefono.trim().length > 20) {
      found.telefono = 'Máximo 20 caracteres.';
    }
    if (values.obraSocial.trim().length > 100) {
      found.obraSocial = 'Máximo 100 caracteres.';
    }
    return found;
  }

  async function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const found = validar();
    setLocales(found);
    if (Object.keys(found).length > 0) return;

    const email = values.email.trim();
    const telefono = values.telefono.trim();
    const obraSocial = values.obraSocial.trim();
    try {
      await onSubmit({
        passwordActual: values.passwordActual,
        ...(email ? { email } : {}),
        ...(telefono ? { telefono } : {}),
        ...(obraSocial ? { obraSocial } : {}),
      });
    } catch {
      // El error ya se muestra con `errores` y el toast de la mutación.
      return;
    }
    setValues(VALORES_VACIOS);
    setEditando(false);
  }

  return (
    <Card>
      <Card.Header>
        <Card.Title>Perfil</Card.Title>
        <Card.Description>
          Email, teléfono y obra social se editan con tu contraseña actual. Los
          datos de identidad y las matrículas se muestran para consulta.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        {!editando ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoNoEditable
                name="nombre-perfil"
                label="Nombre"
                valor={persona.nombre}
              />
              <CampoNoEditable
                name="apellido-perfil"
                label="Apellido"
                valor={persona.apellido}
              />
              <CampoNoEditable
                name="documento-perfil"
                label="DNI"
                valor={
                  persona.numeroDocumento === null
                    ? null
                    : String(persona.numeroDocumento)
                }
              />
              <CampoNoEditable
                name="fecha-nacimiento-perfil"
                label="Fecha de nacimiento"
                valor={persona.fechaNacimiento}
              />
              <CampoNoEditable
                name="sexo-perfil"
                label="Sexo"
                valor={persona.sexo}
              />
              <CampoNoEditable
                name="domicilio-perfil"
                label="Domicilio"
                valor={persona.domicilio}
              />
              {persona.matriculas.map((matricula) => (
                <CampoNoEditable
                  key={matricula.subtipo}
                  name={`matricula-${matricula.subtipo}-perfil`}
                  label={ETIQUETA_MATRICULA[matricula.subtipo]}
                  valor={matricula.numeroMatricula}
                />
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <CampoNoEditable
                name="email-actual-perfil"
                label="Email actual"
                valor={persona.email}
              />
              <CampoNoEditable
                name="telefono-actual-perfil"
                label="Teléfono actual"
                valor={persona.telefono}
              />
              {persona.obraSocial !== undefined ? (
                <CampoNoEditable
                  name="obra-social-actual-perfil"
                  label="Obra social actual"
                  valor={persona.obraSocial}
                />
              ) : null}
            </div>

            <Button
              type="button"
              variant="primary"
              isDisabled={isSubmitting}
              onPress={() => setEditando(true)}
            >
              Editar
            </Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <FormField
              name="email"
              label="Email"
              errorMessage={error('email')}
              description={`Dejá vacío para mantener ${
                persona.email ?? 'el correo actual'
              }.`}
            >
              <Input
                type="email"
                value={values.email}
                placeholder={persona.email ?? ''}
                onChange={(evento) => set('email', evento.target.value)}
              />
            </FormField>

            <FormField
              name="telefono"
              label="Teléfono"
              errorMessage={error('telefono')}
              description="Dejá vacío para mantener el teléfono actual."
            >
              <Input
                type="tel"
                value={values.telefono}
                placeholder={persona.telefono ?? ''}
                onChange={(evento) => set('telefono', evento.target.value)}
              />
            </FormField>

            {persona.obraSocial !== undefined ? (
              <FormField
                name="obraSocial"
                label="Obra social"
                errorMessage={error('obraSocial')}
                description="Dejá vacío para mantener la obra social actual."
              >
                <Input
                  value={values.obraSocial}
                  placeholder={persona.obraSocial ?? ''}
                  onChange={(evento) => set('obraSocial', evento.target.value)}
                />
              </FormField>
            ) : null}

            <FormField
              name="passwordActual-perfil"
              label="Contraseña actual"
              isRequired
              errorMessage={error('passwordActual')}
            >
              <Input
                type="password"
                value={values.passwordActual}
                onChange={(evento) =>
                  set('passwordActual', evento.target.value)
                }
              />
            </FormField>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                isDisabled={isSubmitting}
                onPress={cancelar}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="primary" isDisabled={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar'}
              </Button>
            </div>
          </form>
        )}
      </Card.Content>
    </Card>
  );
}
