// NEXT-16: flat config for ESLint 9 (`next lint` is gone; `pnpm lint` runs `eslint .`).
// Same rules as the old .eslintrc.json: next/core-web-vitals, next/typescript, jsx-a11y/recommended,
// no-console, and the DEMO-01 import ban for the layout-free dashboard and task bodies.
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import jsxA11y from 'eslint-plugin-jsx-a11y';

// eslint-plugin-react-hooks 7 puts the React Compiler rules (refs, purity, set-state-in-effect, …) in its recommended
// preset. Next 15's config had only rules-of-hooks and exhaustive-deps; NEXT-16 keeps exactly those two, because the
// React Compiler is out of scope (plan 61 §4). Turning the compiler rules on is its own ticket.
const KEPT_HOOK_RULES = new Set(['react-hooks/rules-of-hooks', 'react-hooks/exhaustive-deps']);
const compilerHookRulesOff = Object.fromEntries(
  nextVitals
    .flatMap((config) => Object.keys(config.rules ?? {}))
    .filter((rule) => rule.startsWith('react-hooks/') && !KEPT_HOOK_RULES.has(rule))
    .map((rule) => [rule, 'off']),
);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    name: 'get-it-done/react-hooks-as-in-next-15',
    rules: compilerHookRulesOff,
  },
  // eslint-config-next already registers the jsx-a11y plugin (the same copy), so take only the preset's rules.
  {
    name: 'jsx-a11y/recommended',
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    rules: jsxA11y.flatConfigs.recommended.rules,
  },
  {
    name: 'get-it-done/rules',
    // ESLint 8 (next lint) did not report unused disable comments; ESLint 9 does by default.
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    // `next lint` only linted src/ (and the app/pages/components/lib dirs); `eslint .` also reaches the Node CLI
    // scripts, whose console output is the point.
    name: 'get-it-done/scripts',
    files: ['scripts/**'],
    rules: { 'no-console': 'off' },
  },
  {
    name: 'get-it-done/demo-01',
    files: ['src/app/components/dashboard/**/*.{ts,tsx}', 'src/app/components/tasks/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/lib/query/queries',
              importNames: ['useProfile', 'useUnreadCount', 'useNotifications'],
              message: 'Layout-only hook: this folder is rendered by /demo without a layout (DEMO-01).',
            },
            {
              name: '@/lib/query/notifications',
              message: 'Notification queries are layout-only; this folder is rendered by /demo (DEMO-01).',
            },
            {
              name: '@/lib/useNotificationStream',
              message: 'The notification stream is mounted by MainLayout only (DEMO-01).',
            },
            {
              name: '@/app/components/MainLayout',
              message: 'The body must stay layout-free: /demo renders it without MainLayout (DEMO-01).',
            },
            {
              name: '@/app/utils/utils',
              importNames: ['getAccessToken', 'parseJwt'],
              message: 'The demo has no token; do not read it here (DEMO-01).',
            },
          ],
        },
      ],
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'coverage/**', '.codegraph/**', '.claude/**']),
]);

export default eslintConfig;
