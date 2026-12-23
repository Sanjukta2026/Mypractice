import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';

export default tseslint.config(
    {
        ignores: ['node_modules/**', 'test-results/**', 'playwright-report/**', 'allure-results/**', 'allure-report/**', 'reports/**', '**/*.cjs', 'eslint.config.mjs'],
    },

    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,

    {
        languageOptions: {
            parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
        },
    },

    {
        // Test files and the code they use
        ...playwright.configs['flat/recommended'],
        files: ['tests/**/*.ts', 'pages/**/*.ts', 'fixtures/**/*.ts', 'utils/**/*.ts'],
        rules: {
            ...playwright.configs['flat/recommended'].rules,

            // A forgotten await is the most common reason a test is flaky or passes without checking anything
            '@typescript-eslint/no-floating-promises': 'error',
            '@typescript-eslint/await-thenable': 'error',

            // No fixed sleeps: wait for a condition
            'playwright/no-wait-for-timeout': 'error',
            'playwright/no-focused-test': 'error',
            'playwright/no-skipped-test': 'off',
            'playwright/no-force-option': 'error',
            'playwright/missing-playwright-await': 'error',
            'playwright/no-useless-await': 'error',
            'playwright/no-conditional-in-test': 'off',
            '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],

            // Style rules without effect on whether a test is stable
            'playwright/prefer-locator': 'off',
            'playwright/prefer-to-have-length': 'off',
            'playwright/no-nested-step': 'off',
            '@typescript-eslint/require-await': 'off',

            'playwright/expect-expect': 'off',
            'playwright/no-conditional-expect': 'off',
            'playwright/no-standalone-expect': 'off',
        },
    },
);
