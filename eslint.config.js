// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['.expo/*', 'dist/*', 'dist-e2e/*', 'e2e/screenshots/*', 'ios/*', 'android/*', 'supabase/functions/*'],  // Deno code: checked with `deno check`,
  },
  {
    // Node scripts for the web end-to-end test.
    files: ['e2e/**/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: { 'import/no-named-as-default-member': 'off' },
  },
]);
