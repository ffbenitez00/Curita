import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';

import { AsistenteIA } from '@/components/dashboard/AsistenteIA';
import { IaFormulariosProvider } from '@/context/IaFormulariosContext';
import { useRegistrarFormularioIA } from '@/context/ia-formularios';
import type { FormularioIA } from '@/types/ia';

const FORMULARIOS_DEMO: FormularioIA[] = [
  {
    id: 'paciente',
    titulo: 'Nuevo paciente',
    ruta: '/dashboard/pacientes',
    permiso: 'pacientes.crear',
    acciones: ['confirmar'],
    campos: [
      {
        nombre: 'numeroDocumento',
        etiqueta: 'Documento',
        regla: 'documento',
        requerido: true,
      },
      { nombre: 'nombre', etiqueta: 'Nombre', regla: 'texto', requerido: true },
      { nombre: 'sexo', etiqueta: 'Sexo', regla: 'opcion', requerido: true },
    ],
  },
];

/** Simula el formulario abierto: solo reporta estado, no renderiza campos. */
function FormularioRegistrado() {
  useRegistrarFormularioIA('paciente', true, () => {}, {
    clave: 'demo',
    estado: () => ({
      paso: 'datos',
      valores: {
        numeroDocumento: '30111222',
        nombre: 'Juan',
        apellido: 'Pérez',
        sexo: 'Masculino',
      },
      faltan: [],
      accionesDisponibles: ['confirmar'],
    }),
    ejecutar: () => true,
  });
  return null;
}

const meta = {
  title: 'Dashboard/Asistente IA',
  component: AsistenteIA,
  decorators: [
    (Story) => (
      <MemoryRouter>
        <IaFormulariosProvider formularios={FORMULARIOS_DEMO}>
          <Story />
        </IaFormulariosProvider>
      </MemoryRouter>
    ),
  ],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    nombre: 'Franco',
    rutas: [
      {
        id: '/dashboard/turnos',
        titulo: 'Turnos',
        descripcion: 'Agenda del hospital.',
        permiso: 'turnos.ver',
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPCIONISTA'],
      },
    ],
    respuesta: {
      respuesta:
        '**Pasos para programar turnos**\n\n1. Entrá a Turnos.\n2. Elegí la tanda.',
      rutas: [
        {
          id: '/dashboard/turnos',
          titulo: 'Turnos',
          descripcion: 'Agenda del hospital.',
          permiso: 'turnos.ver',
          roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPCIONISTA'],
        },
      ],
      campos: [],
      faltan: [],
      formularioSugerido: null,
      accion: null,
      normalizaciones: [],
    },
    historial: [
      { id: '1', rol: 'usuario', contenido: '¿Cómo programo turnos?' },
      {
        id: '2',
        rol: 'asistente',
        contenido:
          '**Pasos para programar turnos**\n\n1. Entrá a Turnos.\n2. Elegí la tanda.',
      },
    ],
    error: null,
    isLoading: false,
    onConsultar: () => {},
    onLimpiarHistorial: () => {},
  },
  tags: ['autodocs'],
} satisfies Meta<typeof AsistenteIA>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConRespuesta: Story = {};

export const Generando: Story = {
  args: { isLoading: true, respuesta: null },
};

export const Minimizado: Story = {
  args: { isOpen: false },
};

export const ConError: Story = {
  args: { error: 'No se pudo consultar al asistente.' },
};

/** Cada respuesta conserva sus accesos: los botones siguen disponibles aunque
 *  haya mensajes posteriores. La carga guiada abre el formulario e indica qué
 *  datos necesita, sin consultar de nuevo al asistente. */
export const CargaGuiada: Story = {
  args: {
    rutas: [
      {
        id: '/dashboard/pacientes',
        titulo: 'Pacientes',
        descripcion: 'Alta y consulta de pacientes.',
        permiso: 'pacientes.ver',
        roles: null,
      },
    ],
    respuesta: {
      respuesta: 'Voy a ayudarte a cargar el paciente.',
      rutas: [],
      campos: [],
      faltan: [],
      formularioSugerido: null,
      accion: null,
      normalizaciones: [],
    },
    historial: [
      { id: '1', rol: 'usuario', contenido: 'Quiero cargar un paciente' },
      {
        id: '2',
        rol: 'asistente',
        contenido: 'Voy a ayudarte a cargar el paciente.',
        rutas: ['/dashboard/pacientes'],
        formulario: {
          id: 'paciente',
          titulo: 'Nuevo paciente',
          ruta: '/dashboard/pacientes',
        },
      },
      { id: '3', rol: 'usuario', contenido: 'Juan Pérez' },
    ],
  },
};

/** El formulario está completo y el chat muestra el resumen con la
 *  confirmación explícita: el alta solo ocurre con ese clic. */
export const Confirmacion: Story = {
  render: (args) => (
    <>
      <AsistenteIA {...args} />
      <FormularioRegistrado />
    </>
  ),
  args: {
    respuesta: {
      respuesta:
        'Ya están todos los datos. Revisá el resumen y confirmá el alta.',
      rutas: [],
      campos: [],
      faltan: [],
      formularioSugerido: null,
      accion: null,
      normalizaciones: [
        {
          nombre: 'sexo',
          etiqueta: 'Sexo',
          original: 'Hombre',
          valor: 'Masculino',
        },
      ],
    },
    historial: [
      { id: '1', rol: 'usuario', contenido: 'Quiero cargar un paciente' },
      {
        id: '2',
        rol: 'asistente',
        contenido:
          'Ya están todos los datos. Revisá el resumen y confirmá el alta.',
        normalizaciones: [
          {
            nombre: 'sexo',
            etiqueta: 'Sexo',
            original: 'Hombre',
            valor: 'Masculino',
          },
        ],
      },
    ],
  },
};
