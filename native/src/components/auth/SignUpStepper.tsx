import { Text, View } from 'react-native';

type StepState = 'completed' | 'current' | 'upcoming';

type Props = {
  steps: readonly string[];
  currentStep: number;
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
  completed: 'bg-primary-light',
  current: 'bg-primary-dark',
  upcoming: 'bg-pale-grey',
};

const badgeTextClasses: Record<StepState, string> = {
  completed: 'text-darkest-primary',
  current: 'text-pure-white',
  upcoming: 'text-muted',
};

const labelClasses: Record<StepState, string> = {
  completed: 'text-primary-dark',
  current: 'text-darkest-primary font-semibold',
  upcoming: 'text-muted',
};

const connectorClasses: Record<StepState, string> = {
  completed: 'bg-primary-light',
  current: 'bg-primary-light',
  upcoming: 'bg-pale-grey',
};

export function SignUpStepper({ steps, currentStep }: Props) {
  return (
    <View className="w-full flex-row items-start">
      {steps.map((label, index) => {
        const state = stepState(index, currentStep);
        const leftSegment: StepState = index - 1 < currentStep ? 'completed' : 'upcoming';
        const rightSegment: StepState = index < currentStep ? 'completed' : 'upcoming';

        return (
          <View key={label} className="flex-1 items-center">
            <View className="w-full flex-row items-center">
              <View
                className={`h-0.5 flex-1 ${index === 0 ? 'bg-transparent' : connectorClasses[leftSegment]}`}
              />
              <View
                className={`z-10 size-8 shrink-0 items-center justify-center rounded-full ${badgeClasses[state]}`}
              >
                <Text className={`text-sm font-semibold ${badgeTextClasses[state]}`}>
                  {index + 1}
                </Text>
              </View>
              <View
                className={`h-0.5 flex-1 ${index === steps.length - 1 ? 'bg-transparent' : connectorClasses[rightSegment]}`}
              />
            </View>
            <Text className={`mt-2 text-center text-xs leading-tight ${labelClasses[state]}`}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
