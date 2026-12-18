import { defineConfig } from 'oxlint';
import recommended from 'oxlint-config-satya164/recommended';
import typechecked from 'oxlint-config-satya164/typechecked';
import vitest from 'oxlint-config-satya164/vitest';

export default defineConfig({
  extends: [recommended, vitest, typechecked],

  rules: {
    'import/extensions': ['error', 'ignorePackages'],
    'no-await-in-loop': 'off',
  },

  overrides: [
    {
      files: ['**/*.{ts,mts,tsx}'],
      rules: {
        'typescript/no-unsafe-argument': 'off',
        'typescript/no-unsafe-assignment': 'off',
        'typescript/no-unsafe-call': 'off',
        'typescript/no-unsafe-member-access': 'off',
        'typescript/no-unnecessary-condition': 'off',
        'typescript/strict-boolean-expressions': 'off',
      },
    },
  ],

  ignorePatterns: ['.yarn/', '**/lib/', '**/templates/', '**/__fixtures__/'],
});
