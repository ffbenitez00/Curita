import type { Preview } from '@storybook/react-vite';

import '../src/index.css';

const preview: Preview = {
  parameters: {
    layout: 'centered',
    backgrounds: {
      options: {
        'pale-grey': { name: 'Pale Grey', value: '#FAFAFA' },
        'pure-white': { name: 'Pure White', value: '#FFFFFF' },
      },
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: 'todo',
    },
  },
  initialGlobals: {
    backgrounds: { value: 'pale-grey' },
  },
  decorators: [
    (Story) => (
      <div className="light font-sans text-foreground">
        <Story />
      </div>
    ),
  ],
};

export default preview;
