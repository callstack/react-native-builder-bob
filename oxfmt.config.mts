import { defineConfig } from 'oxfmt';

export default defineConfig({
  printWidth: 80,
  singleQuote: true,
  tabWidth: 2,
  trailingComma: 'es5',
  useTabs: false,
  sortPackageJson: false,

  ignorePatterns: [
    '**/lib/',
    '**/templates/',
    '**/__fixtures__/',
    '**/CHANGELOG.md',
  ],
});
