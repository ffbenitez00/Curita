const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');

module.exports = [
  ...expoConfig,
  prettier,
  {
    ignores: [
      'dist/*',
      'android/*',
      'ios/*',
      '.expo/*',
      'node_modules/*',
      'expo-env.d.ts',
      'uniwind-env.d.ts',
      'uniwind-types.d.ts',
    ],
  },
];
