import {
  Button,
  Modal as HeroUIModal,
  Pressable,
  Spinner,
} from '@heroui/react';
import type { ReactNode } from 'react';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  description?: string;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onConfirm?: () => void;
  confirmLabel?: string;
  /** `danger-soft` para confirmaciones destructivas. */
  confirmVariant?: 'primary' | 'danger-soft';
  /** Bloquea la confirmación hasta que se cumpla una segunda verificación. */
  confirmDisabled?: boolean;
  cancelLabel?: string;
  children: ReactNode;
};

/**
 * Modal sobre los slots de HeroUI v3 (Backdrop > Container > Dialog).
 *
 * Ojo: `HeroUIModal` es solo la raiz (`DialogTrigger` de React Aria). Si se le
 * pasan los hijos directamente no se arma ningun overlay: el contenido queda
 * renderizado en linea dentro de la pagina y, ademas, cada `Button` de HeroUI
 * que descienda de esa raiz recibe el press del trigger, por lo que cualquier
 * clic interno cierra el modal (al elegir un rol, al confirmar, etc.).
 */
export function Modal({
  isOpen,
  onOpenChange,
  title,
  description,
  isLoading = false,
  isError = false,
  errorMessage,
  onConfirm,
  confirmLabel = 'Confirmar',
  confirmVariant = 'primary',
  confirmDisabled = false,
  cancelLabel = 'Cancelar',
  children,
}: Props) {
  return (
    <HeroUIModal isOpen={isOpen} onOpenChange={onOpenChange}>
      {/*
        La raiz de HeroUI es un `DialogTrigger` de React Aria: espera un hijo
        presionable y avisa por consola cuando no lo hay. Este boton oculto y
        deshabilitado cumple el requisito sin convertir nada en disparador del
        modal (lo abre el boton de la pagina que lo renderiza).
      */}
      <Pressable isDisabled>
        <button
          type="button"
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
        />
      </Pressable>

      <HeroUIModal.Backdrop>
        <HeroUIModal.Container placement="center" size="lg">
          <HeroUIModal.Dialog>
            <HeroUIModal.Header>
              <HeroUIModal.Heading>{title}</HeroUIModal.Heading>
              {description ? (
                <p className="text-primary-dark/60">{description}</p>
              ) : null}
            </HeroUIModal.Header>

            <HeroUIModal.Body>
              {isLoading ? (
                <div
                  role="status"
                  aria-label="Procesando"
                  className="flex min-h-40 items-center justify-center"
                >
                  <Spinner />
                </div>
              ) : isError ? (
                <div
                  role="alert"
                  className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-pure-white p-6 text-center"
                >
                  <p className="text-sm text-red-600">
                    {errorMessage ?? 'Ocurrió un error.'}
                  </p>
                </div>
              ) : (
                children
              )}
            </HeroUIModal.Body>

            <HeroUIModal.Footer className="gap-2 border-t border-border pt-4">
              <Button
                variant="ghost"
                onPress={() => onOpenChange(false)}
                isDisabled={isLoading}
              >
                {cancelLabel}
              </Button>
              {onConfirm ? (
                <Button
                  variant={confirmVariant}
                  onPress={onConfirm}
                  isDisabled={isLoading || confirmDisabled}
                  className="w-auto"
                >
                  {isLoading ? <Spinner /> : confirmLabel}
                </Button>
              ) : null}
            </HeroUIModal.Footer>
          </HeroUIModal.Dialog>
        </HeroUIModal.Container>
      </HeroUIModal.Backdrop>
    </HeroUIModal>
  );
}
