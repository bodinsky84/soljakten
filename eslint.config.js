// ESLint 9 flat config. Hålls medvetet smal: bara fångar buggar (inte stilfrågor — Prettier kan tas in senare).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'android/**',
      'coverage/**',
      '.husky/**',
      '*.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Använder `any` på flera ställen pga AI Studio-MVP — lyfts gradvis.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['server/**/*.ts', 'scripts/**/*.{ts,mjs,js}', 'tests/**/*.ts'],
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-namespace': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    // Service worker har egna globals (self, caches, clients).
    files: ['public/service-worker.js', '**/*.sw.js', '**/sw.ts'],
    languageOptions: {
      globals: { ...globals.serviceworker },
    },
  },
  {
    // App.tsx-monoliten har @ts-ignore + tidiga AI Studio-mönster — tas gradvis.
    // Höj nivån när App.tsx splittats till features/.
    files: ['src/App.tsx'],
    rules: {
      '@typescript-eslint/ban-ts-comment': 'warn',
    },
  },
);
