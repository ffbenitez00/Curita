import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@heroui/react';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthContext } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { idVista } from '@/lib/vista-utils';
import { conSesion } from '@/stories/decorators';

const meta = {
  title: 'Componentes/Toast',
  decorators: [
    (Story) => (
      <AuthContext.Provider value={conSesion}>
        <ToastProvider>
          <Story />
        </ToastProvider>
      </AuthContext.Provider>
    ),
  ],
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj;

function ToastDemo() {
  const { showToast, hideToast, toasts } = useToast();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          onPress={() =>
            showToast({
              type: 'success',
              title: 'Éxito',
              description: 'La operación se completó correctamente.',
            })
          }
        >
          Éxito
        </Button>
        <Button
          variant="danger"
          onPress={() =>
            showToast({
              type: 'error',
              title: 'Error',
              description: 'Ocurrió un error inesperado.',
            })
          }
        >
          Error
        </Button>
        <Button
          variant="secondary"
          onPress={() =>
            showToast({
              type: 'warning',
              title: 'Advertencia',
              description: 'Esta acción no se puede deshacer.',
            })
          }
        >
          Advertencia
        </Button>
        <Button
          variant="secondary"
          onPress={() =>
            showToast({
              type: 'info',
              title: 'Información',
              description: 'Se ha guardado el borrador.',
            })
          }
        >
          Info
        </Button>
        <Button
          variant="ghost"
          onPress={() =>
            showToast({
              type: 'success',
              title: 'Sin descripción',
              duration: 0,
            })
          }
        >
          Persistente
        </Button>
        <Button
          variant="secondary"
          onPress={() =>
            showToast({
              type: 'warning',
              title: 'Rol no seleccionado',
              description: 'Tu rol actual no habilita esta operación.',
              rolesSugeridos: [idVista('rol-admin', 'global')],
              duration: 0,
            })
          }
        >
          Rol no seleccionado
        </Button>
      </div>
      {toasts.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Toasts activos: {toasts.length}</p>
          {toasts.map((t: { id: string; type: string; title: string }) => (
            <div
              key={t.id}
              className="flex items-center gap-2 rounded bg-gray-100 p-2 text-xs"
            >
              <span className="font-mono">{t.id}</span>
              <span>
                {t.type}: {t.title}
              </span>
              <Button variant="ghost" size="sm" onPress={() => hideToast(t.id)}>
                Cerrar
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const Default: Story = {
  name: 'Demostración interactiva',
  render: () => <ToastDemo />,
};
