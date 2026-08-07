/**
 * Jest setup for an Expo app.
 *
 * `jest-expo` supplies the React Native transform, module mapping and the
 * platform-extension resolution (.ios.tsx / .android.tsx) that plain ts-jest
 * cannot do. Tests live beside the code they cover in __tests__ folders, never
 * under src/app — Expo Router treats every file there as a route.
 */
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts?(x)'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
  },
  collectCoverageFrom: ['src/lib/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
  // Expo and React Native ship untranspiled ESM; everything else stays ignored
  // so the suite does not pay to transform all of node_modules.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@maplibre/.*))',
  ],
};
