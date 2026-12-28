import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

/** Which modules each API module may use. Everything else is a boundary violation. */
const MODULE_DEPENDENCIES = {
  cases: [],
  llm: [],
  agents: ['llm'],
  policy: [],
  audit: [],
  actions: ['audit'],
  review: ['cases', 'agents', 'policy', 'actions', 'audit'],
};
const MODULE_NAMES = Object.keys(MODULE_DEPENDENCIES).join('|');

const moduleBoundaries = Object.entries(MODULE_DEPENDENCIES).map(([name, dependencies]) => ({
  files: [`apps/api/src/modules/${name}/**/*.ts`],
  // Tests may build fixtures from other modules, but still only through their index.
  ignores: ['**/*.test.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: `^(\\.\\./)+(?!(${[name, ...dependencies].join('|')})/)(${MODULE_NAMES})/`,
            message: `The ${name} module may use only: ${dependencies.join(', ') || 'no other module'}.`,
          },
          {
            regex: `^(\\.\\./)+(${MODULE_NAMES})/(?!index\\.js$)`,
            message: 'Use another module only through its index.js.',
          },
        ],
      },
    ],
  },
}));

export default defineConfig(
  globalIgnores(['**/dist/**', '**/coverage/**', 'apps/api/src/generated/**']),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['apps/api/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: `(^|/)(${MODULE_NAMES})/(?!index\\.js$)`,
              message: 'Use another module only through its index.js.',
            },
          ],
        },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
    },
  },
  ...moduleBoundaries,
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
  },
);
