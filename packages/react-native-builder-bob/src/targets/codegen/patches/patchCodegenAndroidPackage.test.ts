import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import fs from 'fs-extra';
import type { Report } from '../../../types.ts';
import { patchCodegenAndroidPackage } from './patchCodegenAndroidPackage.ts';

const mockPackageJson = {
  codegenConfig: {
    outputDir: {
      android: 'android/generated',
    },
    android: {
      javaPackageName: 'com.bobtest',
    },
  },
};

const mockReport: Report = {
  info: console.log,
  warn: console.log,
  error: console.error,
  success: console.log,
};

const mockJavaModuleSpec = `
/**
 * Some comment
 */

package com.facebook.fbreact.specs;

import com.example.exampleimport;

class SomeClass {
  public void someMethod() {
    // some code
  }
}`;

const mockJavaViewSpec = `
/**
  * Some comment
  */

package com.facebook.react.viewmanagers;

public interface SomeInterface<T extends View> {
  void setColor(T view, @Nullable String value);
}
`;

describe('patchCodegenAndroidPackage', () => {
  let projectPath: string;
  let moduleSpecsPath: string;

  beforeEach(async () => {
    projectPath = await fs.mkdtemp(path.join(os.tmpdir(), 'bob-android-'));
    moduleSpecsPath = path.join(
      projectPath,
      'android/generated/java/com/facebook/fbreact/specs'
    );

    await fs.outputFile(
      path.join(moduleSpecsPath, 'NativeBobtestSpec.java'),
      mockJavaModuleSpec
    );
  });

  afterEach(async () => {
    await fs.remove(projectPath);
  });

  test('moves the files to correct dir', async () => {
    await patchCodegenAndroidPackage(projectPath, mockPackageJson, mockReport);

    const expectedDir = path.resolve(
      projectPath,
      'android/generated/java/com/bobtest'
    );

    expect(await fs.pathExists(expectedDir)).toBe(true);
  });

  test('replaces the package name in the files', async () => {
    await patchCodegenAndroidPackage(projectPath, mockPackageJson, mockReport);

    const expectedDir = path.resolve(
      projectPath,
      'android/generated/java/com/bobtest'
    );

    const expectedFile = path.resolve(expectedDir, 'NativeBobtestSpec.java');

    const fileContent = await fs.readFile(expectedFile, 'utf8');

    expect(fileContent).toContain('package com.bobtest;');
  });

  test('removes the old package dir', async () => {
    await patchCodegenAndroidPackage(projectPath, mockPackageJson, mockReport);

    expect(await fs.pathExists(moduleSpecsPath)).toBe(false);
  });

  test("doesn't delete the view manager specs", async () => {
    const mockPackageJsonWithTypeAll = {
      ...mockPackageJson,
      codegenConfig: {
        ...mockPackageJson.codegenConfig,
        type: 'all',
      },
    };

    const viewSpec = path.join(
      projectPath,
      'android/generated/java/com/facebook/react/viewmanagers/BobtestViewManagerInterface.java'
    );

    await fs.outputFile(viewSpec, mockJavaViewSpec);

    await patchCodegenAndroidPackage(
      projectPath,
      mockPackageJsonWithTypeAll,
      mockReport
    );

    expect(await fs.pathExists(viewSpec)).toBe(true);
  });
});
