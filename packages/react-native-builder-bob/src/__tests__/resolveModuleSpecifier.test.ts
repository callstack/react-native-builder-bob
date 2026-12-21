import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { expect, test } from 'vitest';
import { resolveModuleSpecifier } from '../utils/resolveModuleSpecifier.ts';

const jsExtensions = ['ts', 'tsx', 'js', 'jsx'].map((source) => ({
  source,
  output: 'js',
}));

const explicitJsExtensions = ['ts', 'tsx'].map((source) => ({
  source,
  output: 'js',
}));

const declarationExtensions = [{ source: 'd.ts', output: 'js' }];

const explicitDeclarationExtensions = ['ts', 'tsx'].map((source) => ({
  source,
  emitted: declarationExtensions,
}));

const resolve = async (
  files: string[],
  specifier: string,
  mode: 'js' | 'declaration' = 'js',
  platforms?: string[]
) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bob-resolve-'));

  try {
    await Promise.all(
      files.map(async (file) => fs.outputFile(path.join(root, file), ''))
    );

    return resolveModuleSpecifier({
      filepath: path.join(root, 'src/index.ts'),
      specifier,
      extensions: mode === 'js' ? jsExtensions : declarationExtensions,
      explicitExtensions:
        mode === 'js' ? explicitJsExtensions : explicitDeclarationExtensions,
      platforms,
    });
  } finally {
    await fs.remove(root);
  }
};

test('adds output extensions to relative module specifiers', async () => {
  expect(await resolve(['src/foo.ts'], './foo')).toBe('./foo.js');
});

test('keeps non-relative module specifiers unchanged', async () => {
  expect(await resolve([], 'react')).toBe('react');
});

test('replaces explicit source extensions', async () => {
  expect(await resolve(['src/foo.ts'], './foo.ts')).toBe('./foo.js');
});

test('expands folder imports to index files', async () => {
  expect(await resolve(['src/foo/index.ts'], './foo')).toBe('./foo/index.js');
});

test('keeps imports extensionless when a platform-specific file exists', async () => {
  expect(await resolve(['src/foo.ts', 'src/foo.ios.ts'], './foo')).toBe(
    './foo'
  );
});

test('keeps platform resolution when the source extensions differ', async () => {
  expect(await resolve(['src/foo.tsx', 'src/foo.ios.ts'], './foo')).toBe(
    './foo'
  );
});

test('keeps folder imports extensionless when a platform-specific index file exists', async () => {
  expect(
    await resolve(['src/foo/index.ts', 'src/foo/index.ios.ts'], './foo')
  ).toBe('./foo');
});

test('keeps imports extensionless when only a platform-specific file exists next to a folder with the same name', async () => {
  expect(await resolve(['src/foo.ios.ts', 'src/foo/index.ts'], './foo')).toBe(
    './foo'
  );
});

test('prefers files over folders with the same name', async () => {
  expect(await resolve(['src/foo.tsx', 'src/foo/index.ts'], './foo')).toBe(
    './foo.js'
  );
});

test('expands folder imports with a trailing slash to index files', async () => {
  expect(await resolve(['src/foo.ts', 'src/foo/index.ts'], './foo/')).toBe(
    './foo/index.js'
  );
});

test('expands folder imports with a trailing slash even when a platform-specific file exists next to the folder', async () => {
  expect(await resolve(['src/foo.ios.ts', 'src/foo/index.ts'], './foo/')).toBe(
    './foo/index.js'
  );
});

test('keeps imports extensionless for platforms from the platforms option', async () => {
  expect(
    await resolve(['src/foo.ts', 'src/foo.custom.ts'], './foo', 'js', [
      'custom',
    ])
  ).toBe('./foo');
});

test('adds output extensions for platforms missing from the platforms option', async () => {
  expect(
    await resolve(['src/foo.ts', 'src/foo.ios.ts'], './foo', 'js', ['android'])
  ).toBe('./foo.js');
});

test('replaces explicit source extensions even when a platform-specific file exists', async () => {
  expect(await resolve(['src/foo.ts', 'src/foo.ios.ts'], './foo.ts')).toBe(
    './foo.js'
  );
});

test('keeps imports extensionless when nothing matches', async () => {
  expect(await resolve([], './foo')).toBe('./foo');
});

test('replaces explicit source extensions when an emitted file exists', async () => {
  expect(await resolve(['src/foo.d.ts'], './foo.ts', 'declaration')).toBe(
    './foo.js'
  );
});

test('keeps explicit mts source extensions unchanged', async () => {
  expect(await resolve(['src/foo.d.mts'], './foo.mts', 'declaration')).toBe(
    './foo.mts'
  );
});

test('keeps explicit cts source extensions unchanged', async () => {
  expect(await resolve(['src/foo.d.cts'], './foo.cts', 'declaration')).toBe(
    './foo.cts'
  );
});

test('adds extensions to declaration imports even when a platform-specific declaration exists', async () => {
  expect(
    await resolve(
      ['src/foo.d.ts', 'src/foo.ios.d.ts'],
      './foo',
      'declaration',
      []
    )
  ).toBe('./foo.js');
});

test('expands declaration folder imports even when a platform-specific index declaration exists', async () => {
  expect(
    await resolve(
      ['src/foo/index.d.ts', 'src/foo/index.ios.d.ts'],
      './foo',
      'declaration',
      []
    )
  ).toBe('./foo/index.js');
});

test('replaces explicit source declaration imports even when a platform-specific declaration exists', async () => {
  expect(
    await resolve(
      ['src/foo.d.ts', 'src/foo.ios.d.ts'],
      './foo.ts',
      'declaration'
    )
  ).toBe('./foo.js');
});
