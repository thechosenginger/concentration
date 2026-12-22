module.exports = {
  displayName: 'ui',
  preset: '../../jest.preset.js',
  transform: {
    '^(?!.*\\.(js|jsx|ts|tsx|css|json)$)': '@nx/react/plugins/jest',
    '^.+\\.[tj]sx?$': ['babel-jest', { presets: ['@nx/react/babel'] }],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  // Use the same MUI styling engine as the app (see webpack.config.js), so
  // tests catch styled-components-only failures.
  moduleNameMapper: { '^@mui/styled-engine$': '@mui/styled-engine-sc' },
  coverageDirectory: '../../coverage/apps/ui',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
};
