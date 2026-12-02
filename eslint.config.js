import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dist-*', 'node_modules', 'playwright-report', 'test-results', 'public'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Player-facing text must come from i18n (T-004). Flags letters in JSX text,
    // string literals rendered as children, and text-bearing attributes.
    // Debug tools are dev-only and exempt.
    files: ['src/**/*.tsx'],
    ignores: ['src/debug/**', 'src/**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXText[value=/[A-Za-zА-Яа-яЁё]/]',
          message: 'Player-facing text must use an i18n key (t()).',
        },
        {
          selector: 'JSXExpressionContainer > Literal[value=/[A-Za-zА-Яа-яЁё]/]',
          message: 'Player-facing text must use an i18n key (t()).',
        },
        {
          selector:
            'JSXAttribute[name.name=/^(aria-label|aria-description|title|alt|placeholder|label)$/] > Literal[value=/\\S/]',
          message: 'Text attributes must use an i18n key (t()).',
        },
      ],
    },
  },
);
