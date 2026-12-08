type StepState = 'completed' | 'current' | 'upcoming';

type Props = {
  steps: readonly string[];
  currentStep: number;
  /** Los pasos ya completados siguen siendo navegables hacia atrás. */
  onStepClick?: (step: number) => void;
};

function stepState(index: number, currentStep: number): StepState {
  if (index < currentStep) {
    return 'completed';
  }
  if (index === currentStep) {
    return 'current';
  }
  return 'upcoming';
}

const badgeClasses: Record<StepState, string> = {
  completed: 'bg-primary-light text-darkest-primary',
  current: 'bg-primary-dark text-pure-white',
  upcoming: 'bg-pale-grey text-gray-400',
};

const labelClasses: Record<StepState, string> = {
  completed: 'text-primary-dark',
  current: 'text-darkest-primary font-semibold',
  upcoming: 'text-gray-400',
};

const connectorClasses: Record<StepState, string> = {
  completed: 'bg-primary-light',
  current: 'bg-primary-light',
  upcoming: 'bg-pale-grey',
};

export function SignUpStepper({ steps, currentStep, onStepClick }: Props) {
  return (
    <ol className="flex w-full items-start" aria-label="Pasos del registro">
      {steps.map((label, index) => {
        const state = stepState(index, currentStep);
        const leftSegment: StepState =
          index - 1 < currentStep ? 'completed' : 'upcoming';
        const rightSegment: StepState =
          index < currentStep ? 'completed' : 'upcoming';

        return (
          <li
            key={label}
            aria-current={state === 'current' ? 'step' : undefined}
            className="flex flex-1 flex-col items-center"
          >
            <div className="flex w-full items-center">
              <span
                aria-hidden="true"
                className={`h-0.5 flex-1 transition-colors duration-300 ${index === 0 ? 'bg-transparent' : connectorClasses[leftSegment]}`}
              />
              <button
                type="button"
                aria-label={`Paso ${index + 1}: ${label}`}
                disabled={index >= currentStep || !onStepClick}
                onClick={() => onStepClick?.(index)}
                className={`z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-300 disabled:cursor-default ${badgeClasses[state]}`}
              >
                {index + 1}
              </button>
              <span
                aria-hidden="true"
                className={`h-0.5 flex-1 transition-colors duration-300 ${index === steps.length - 1 ? 'bg-transparent' : connectorClasses[rightSegment]}`}
              />
            </div>
            <span
              className={`mt-2 text-center text-xs leading-tight transition-colors duration-300 ${labelClasses[state]}`}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
