import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import fs from 'fs-extra';
import { removeCodegenAppLevelCode } from './removeCodegenAppLevelCode.ts';

const mockPackageJson = {
  codegenConfig: {
    outputDir: {
      android: 'android/generated',
      ios: 'ios/generated',
    },
  },
};

const outputDirs = Object.values(mockPackageJson.codegenConfig.outputDir);

describe('removeCodegenAppLevelCode', () => {
  let projectPath: string;

  beforeEach(async () => {
    projectPath = await fs.mkdtemp(path.join(os.tmpdir(), 'bob-codegen-'));
  });

  afterEach(async () => {
    await fs.remove(projectPath);
  });

  const writeFiles = async (files: string[]) => {
    await Promise.all(
      outputDirs.flatMap((dir) =>
        files.map(async (file) =>
          fs.outputFile(path.join(projectPath, dir, file), '')
        )
      )
    );
  };

  test.each(outputDirs)('removes app-level files from %s', async (dir) => {
    await writeFiles([
      'RCTAppDependencyProvider.h',
      'RCTAppDependencyProvider.mm',
      'RCTModulesConformingToProtocolsProvider.h',
      'RCTModulesConformingToProtocolsProvider.mm',
      'RCTThirdPartyComponentsProvider.h',
      'RCTThirdPartyComponentsProvider.mm',
      'ReactAppDependencyProvider.podspec',
    ]);

    await removeCodegenAppLevelCode(projectPath, mockPackageJson);

    expect(await fs.readdir(path.join(projectPath, dir))).toEqual([]);
  });

  test("doesn't crash the process when there are no files to remove", async () => {
    await writeFiles(['someRandomFile']);

    await expect(
      removeCodegenAppLevelCode(projectPath, mockPackageJson)
    ).resolves.not.toThrow();
  });
});
