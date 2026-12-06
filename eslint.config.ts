import { defineConfig, globalIgnores } from 'eslint/config';
import svelte from 'eslint-plugin-svelte';
import typescript from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', 'coverage/', 'playwright-report/', 'test-results/', '.wrangler/']),
  ...svelte.configs.base,
  {
    files: ['**/*.ts', '**/*.svelte'],
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    plugins: { '@typescript-eslint': typescript.plugin },
    languageOptions: {
      parserOptions: { projectService: true, extraFileExtensions: ['.svelte'] },
    },
    rules: {
      'no-debugger': 'error',
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
      'no-empty': 'error',
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-check': false,
          'ts-expect-error': true,
          'ts-ignore': true,
          'ts-nocheck': true,
        },
      ],
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-function-type': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'NewExpression[arguments.length=0][callee.name=/^(Map|WeakMap|Set|WeakSet)$/]:not([typeArguments])',
          message: 'Declare the key and value types of an empty collection.',
        },
        { selector: 'TSUnknownKeyword', message: 'Use a concrete application type.' },
        {
          selector: 'TSAsExpression > TSAsExpression, TSTypeAssertion > TSTypeAssertion',
          message: 'Validate values without chained assertions.',
        },
      ],
    },
  },
  {
    files: ['**/*.ts'],
    languageOptions: { parser: typescript.parser },
  },
  {
    files: ['**/*.svelte'],
    languageOptions: { parserOptions: { parser: typescript.parser } },
  },
  {
    files: ['src/lib/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '**/workspace/**',
            '**/stores/**',
            '**/renderers/**',
            '**/components/**',
            'svelte',
            '@xyflow/**',
          ],
        },
      ],
    },
  },
  {
    files: ['src/lib/workspace/**/*.ts', 'src/lib/stores/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['**/renderers/**', '**/components/**', 'svelte', '@xyflow/**'] },
      ],
    },
  },
);
