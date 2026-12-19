import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import dedent from 'dedent';
import fs from 'fs-extra';
import { getLatestVersion } from 'get-latest-version';
import kleur from 'kleur';
import {
  SUPPORTED_EXPO_VERSION,
  SUPPORTED_MONOREPO_CONFIG_VERSION,
  SUPPORTED_REACT_NATIVE_VERSION,
  SUPPORTED_TEST_APP_REACT_NATIVE_VERSION,
} from '../constants.ts';
import type { TemplateConfiguration } from '../template.ts';
import sortObjectKeys from '../utils/sortObjectKeys.ts';
import { spawn } from '../utils/spawn.ts';

export type ExampleSpmState = 'converted' | 'needs-conversion' | 'none';

const FILES_TO_DELETE = [
  '__tests__',
  '.buckconfig',
  '.eslintrc.js',
  '.flowconfig',
  '.git',
  '.prettierrc.js',
  'App.js',
  'App.tsx',
  'index.js',
  'tsconfig.json',
];

const PACKAGES_TO_REMOVE = [
  '@react-native/eslint-config',
  '@react-native/new-app-screen',
  '@tsconfig/react-native',
  '@types/jest',
  '@types/react-test-renderer',
  '@typescript-eslint/eslint-plugin',
  '@typescript-eslint/parser',
  'babel-jest',
  'eslint',
  'jest',
  'prettier',
  'react-test-renderer',
  'typescript',
  'react-native-safe-area-context',
];

// Get major SDK version (e.g. "59" from "59.0.3")
const SUPPORTED_EXPO_SDK_VERSION = SUPPORTED_EXPO_VERSION.slice(
  0,
  SUPPORTED_EXPO_VERSION.indexOf('.')
);

const PACKAGES_TO_ADD_EXPO_WEB = {
  '@expo/metro-runtime': '~59.0.3',
  'react-native-web': '~0.22.0',
};

async function fetchReactNativeVersion(version: string) {
  const matchedReactNativeVersion = /(\d+\.\d+[-.0-9a-z]*)/.test(version)
    ? version
    : await getLatestVersion('react-native', {
        range: version,
      });

  if (!matchedReactNativeVersion) {
    throw new Error(
      `Could not find a matching version for react-native: ${version}`
    );
  }

  return matchedReactNativeVersion;
}

async function fetchCompatibleExpoSDK(reactNativeVersion: string) {
  const matchedReactNativeVersion =
    await fetchReactNativeVersion(reactNativeVersion);

  const res = await fetch('https://api.expo.dev/v2/versions/latest');

  if (!res.ok) {
    throw new Error(
      `Failed to fetch Expo SDK versions: ${String(res.status)} ${res.statusText}`
    );
  }

  const result = await res.json();

  const version = Object.entries(result.data.sdkVersions).find(
    ([, sdkVersionInfo]) => {
      if (
        typeof sdkVersionInfo === 'object' &&
        sdkVersionInfo != null &&
        'facebookReactNativeVersion' in sdkVersionInfo &&
        typeof sdkVersionInfo.facebookReactNativeVersion === 'string'
      ) {
        const requested = matchedReactNativeVersion.split('.');
        const supported = sdkVersionInfo.facebookReactNativeVersion.split('.');

        return (
          requested[0] === supported[0] &&
          requested[1] === supported[1] &&
          (requested[2] ? requested[2] === supported[2] : true)
        );
      }

      return false;
    }
  )?.[0];

  // Get major SDK version (e.g. "55" from "55.0.0")
  const sdkVersion = version?.split('.')[0];

  if (version == null || sdkVersion == null) {
    throw new Error(
      `Couldn't find a compatible Expo SDK for react-native@${reactNativeVersion}`
    );
  }

  return {
    sdkVersion,
    beta: result.data.sdkVersions[version].beta === true,
    reactNativeVersion: matchedReactNativeVersion,
  };
}

export default async function generateExampleApp({
  config,
  root,
  reactNativeVersion,
}: {
  config: TemplateConfiguration;
  root: string;
  reactNativeVersion: string | undefined;
}) {
  const directory = path.join(root, 'example');

  let args: string[] = [];

  switch (config.example) {
    case 'vanilla':
      if (
        reactNativeVersion != null &&
        reactNativeVersion !== SUPPORTED_REACT_NATIVE_VERSION
      ) {
        console.log(
          `${kleur.blue('ℹ')} Using untested ${kleur.cyan(
            `react-native@${reactNativeVersion}`
          )} for the example`
        );
      }

      // `npx @react-native-community/cli@latest init <projectName> --directory example --skip-install`
      args = [
        `@react-native-community/cli@latest`,
        'init',
        `${config.project.name}Example`,
        '--package-name',
        `${config.project.package}.example`,
        '--directory',
        directory,
        '--version',
        reactNativeVersion ?? SUPPORTED_REACT_NATIVE_VERSION,
        '--skip-install',
        '--skip-git-init',
        '--pm',
        'npm',
      ];
      break;
    case 'test-app':
      {
        // Test App doesn't support a semver range for the version
        const matchedReactNativeVersion = reactNativeVersion
          ? await fetchReactNativeVersion(reactNativeVersion)
          : SUPPORTED_TEST_APP_REACT_NATIVE_VERSION;

        if (
          reactNativeVersion != null &&
          reactNativeVersion !== SUPPORTED_TEST_APP_REACT_NATIVE_VERSION
        ) {
          console.log(
            `${kleur.blue('ℹ')} Using untested ${kleur.cyan(
              `react-native@${matchedReactNativeVersion}`
            )} for the example`
          );
        }

        // `npx --package react-native-test-app@latest init --name ${projectName}Example --destination example --version ${reactNativeVersion}`
        args = [
          '--package',
          `react-native-test-app@latest`,
          'init',
          '--name',
          `${config.project.name}Example`,
          `--destination`,
          directory,
          '--version',
          matchedReactNativeVersion,
          '--platform',
          'ios',
          '--platform',
          'android',
        ];
      }
      break;
    case 'expo': {
      // `npx create-expo-app example --no-install --template blank`
      const {
        sdkVersion,
        beta,
        reactNativeVersion: matchedReactNativeVersion,
      } = reactNativeVersion
        ? await fetchCompatibleExpoSDK(reactNativeVersion)
        : {
            sdkVersion: SUPPORTED_EXPO_SDK_VERSION,
            // FIXME: Set to `false` once the supported SDK is stable.
            beta: true,
            reactNativeVersion: null,
          };

      if (
        sdkVersion !== SUPPORTED_EXPO_SDK_VERSION &&
        matchedReactNativeVersion
      ) {
        console.log(
          `${kleur.blue('ℹ')} Using untested ${kleur.cyan(
            `expo@${sdkVersion}`
          )} with ${kleur.cyan(`react-native@${matchedReactNativeVersion}`)} for the example`
        );
      }

      args = [
        'create-expo-app@latest',
        directory,
        '--no-install',
        '--template',
        // FIXME: The `sdk-*` tag of a beta SDK points to a stale template.
        // The `next` tag points to the latest beta template instead.
        beta ? 'blank@next' : `blank@sdk-${sdkVersion}`,
      ];
      break;
    }
    case undefined:
    case null: {
      // Do nothing
    }
  }

  await spawn('npx', args, {
    env: {
      ...process.env,
      npm_config_yes: 'true',
      // `npx` also installs the peer dependencies of `react-native-test-app`.
      // It picks the latest `react-native`, which can need a newer `react`
      // than `react-native-test-app` accepts, and then the install fails.
      // We only need its `init` command, so skip installing peer dependencies.
      ...(config.example === 'test-app'
        ? { npm_config_legacy_peer_deps: 'true' }
        : null),
    },
  });

  const supportsSwiftPM =
    config.project.moduleConfig === 'turbo-modules' ||
    config.project.viewConfig === 'fabric-view';

  let spmState: ExampleSpmState =
    config.example === 'vanilla' && supportsSwiftPM
      ? 'needs-conversion'
      : 'none';

  if (spmState === 'needs-conversion' && process.platform === 'darwin') {
    // Converting the app to Swift Package Manager needs its dependencies installed.
    // They are removed afterwards, since `yarn` in the root installs them again,
    // together with the library which isn't part of the app yet.
    // The generated `ios/build` is removed as well, since it lists the old dependencies,
    // and `yarn example react-native spm` generates it again with the final ones.
    try {
      await spawn('npm', ['install', '--no-audit', '--no-fund'], {
        cwd: directory,
      });

      await spawn('npx', ['react-native', 'spm', 'add', '--deintegrate'], {
        cwd: directory,
      });

      spmState = 'converted';
    } catch (e) {
      console.warn(
        `${kleur.yellow(
          '⚠'
        )} Could not set up Swift Package Manager (SwiftPM) for the example app. Setup requires CocoaPods (\`pod\`) on PATH.\n${kleur.dim(
          stripVTControlCharacters(e instanceof Error ? e.message : String(e))
        )}`
      );
    } finally {
      await fs.remove(path.join(directory, 'node_modules'));
      await fs.remove(path.join(directory, 'package-lock.json'));
      await fs.remove(path.join(directory, 'ios', 'build'));
    }
  }

  // Remove unnecessary files and folders
  for (const file of FILES_TO_DELETE) {
    await fs.remove(path.join(directory, file));
  }

  // Patch the example app's package.json
  const pkg = await fs.readJSON(path.join(directory, 'package.json'));

  pkg.name = `${config.project.slug}-example`;

  // Remove Jest config for now
  delete pkg.jest;

  // Make sure we have at least empty objects
  // Otherwise generation will fails if package doesn't contain these fields
  pkg.scripts = pkg.scripts ?? {};
  pkg.dependencies = pkg.dependencies ?? {};
  pkg.devDependencies = pkg.devDependencies ?? {};

  const { scripts, dependencies, devDependencies } = pkg;

  delete scripts.test;
  delete scripts.lint;

  const SCRIPTS_TO_ADD =
    config.example === 'expo'
      ? {
          'build:ios': `xcodebuild ONLY_ACTIVE_ARCH=YES ${
            supportsSwiftPM
              ? `-project ios/${config.project.name}Example.xcodeproj`
              : `-workspace ios/${config.project.name}Example.xcworkspace`
          } -UseNewBuildSystem=YES -scheme ${config.project.name}Example -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/build -quiet`,
          'build:android':
            'cd android && ./gradlew assembleDebug -DtestBuildType=debug -Dorg.gradle.jvmargs=-Xmx4g',
        }
      : {
          'build:android':
            'react-native build-android --extra-params "--no-daemon --console=plain -PreactNativeArchitectures=arm64-v8a"',
          'build:ios': `react-native build-ios --mode Debug`,
        };

  if (config.example != null) {
    Object.assign(scripts, SCRIPTS_TO_ADD);
  }

  if (config.example === 'test-app') {
    // `react-native-test-app` doesn't bundle application by default in 'Release' mode.

    const androidBuild = [
      'react-native bundle --entry-file index.js --platform android --dev true --bundle-output dist/main.android.jsbundle --assets-dest dist',
      SCRIPTS_TO_ADD['build:android'],
    ].join(' && ');

    const iosBuild = [
      'react-native bundle --entry-file index.js --platform ios --dev true --bundle-output dist/main.ios.jsbundle --assets-dest dist',
      SCRIPTS_TO_ADD['build:ios'],
    ].join(' && ');

    Object.assign(scripts, {
      'build:android': androidBuild,
      'build:ios': iosBuild,
    });

    const app = await fs.readJSON(path.join(directory, 'app.json'));

    app.android = app.android ?? {};
    app.android.package = `${config.project.package}.example`;
    app.ios = app.ios ?? {};
    app.ios.bundleIdentifier = `${config.project.package}.example`;

    await fs.writeJSON(path.join(directory, 'app.json'), app, {
      spaces: 2,
    });
  }

  PACKAGES_TO_REMOVE.forEach((name) => {
    // oxlint-disable-next-line typescript/no-dynamic-delete
    delete devDependencies[name];
    // oxlint-disable-next-line typescript/no-dynamic-delete
    delete dependencies[name];
  });

  const PACKAGES_TO_ADD_DEV = {
    'react-native-builder-bob': `^${config.versions.bob}`,
    'react-native-monorepo-config': `^${SUPPORTED_MONOREPO_CONFIG_VERSION}`,
  };

  if (
    config.project.moduleConfig === 'nitro-modules' ||
    config.project.viewConfig === 'nitro-view'
  ) {
    const packagesToAddNitro = {
      'react-native-nitro-modules': `^${config.versions.nitro ?? 'latest'}`,
    };

    Object.assign(dependencies, packagesToAddNitro);
  }

  Object.assign(devDependencies, PACKAGES_TO_ADD_DEV);

  if (config.example === 'expo') {
    // Without `--react-native-version`, use our Expo version instead of the template's.
    // The template can pin a version published less than a day ago,
    // which Yarn's `npmMinimalAgeGate` in the generated project rejects.
    const expoVersion: string =
      reactNativeVersion == null ? SUPPORTED_EXPO_VERSION : dependencies.expo;
    const sdkVersion: string = dependencies.expo
      .split('.')[0]
      .replace(/[^\d]/, '');

    let bundledNativeModules: Record<string, string>;

    try {
      const res = await fetch(
        `https://unpkg.com/expo@${expoVersion}/bundledNativeModules.json`
      );

      if (!res.ok) {
        throw new Error(
          `Failed to fetch bundled native modules for Expo SDK ${sdkVersion}: ${String(res.status)} ${res.statusText}`
        );
      }

      bundledNativeModules = await res.json();
    } catch (e) {
      console.warn(
        `${kleur.yellow(
          '⚠'
        )} Failed to fetch compatibility data for Expo SDK ${sdkVersion}: ${kleur.cyan(
          config.example
        )}`
      );

      bundledNativeModules = {};
    }

    if (reactNativeVersion == null) {
      dependencies.expo = `~${SUPPORTED_EXPO_VERSION}`;

      for (const name of Object.keys(dependencies)) {
        dependencies[name] = bundledNativeModules[name] ?? dependencies[name];
      }
    }

    if (config.project.native) {
      scripts.start = 'expo start --dev-client';
      scripts.android = 'expo run:android';
      scripts.ios = 'expo run:ios';

      await fs.appendFile(
        path.join(directory, '.gitignore'),
        '\n' +
          dedent`
          # These folders are generated with prebuild (CNG)
          android/
          ios/
          ` +
          '\n'
      );
    }

    const reactVersion = dependencies.react ?? devDependencies.react;

    if (typeof reactVersion !== 'string') {
      throw new Error("Couldn't find the package 'react' in the example app.");
    }

    Object.entries(PACKAGES_TO_ADD_EXPO_WEB).forEach(([name, version]) => {
      dependencies[name] = bundledNativeModules[name] ?? version;
    });

    dependencies['react-dom'] = reactVersion;
    scripts.web = 'expo start --web';
    scripts['build:web'] = 'expo export --platform web';

    const app = await fs.readJSON(path.join(directory, 'app.json'));

    app.expo.name = `${config.project.name} Example`;
    app.expo.slug = `${config.project.identifier}-example`;
    app.expo.android = app.expo.android ?? {};
    app.expo.android.package = `${config.project.package}.example`;
    app.expo.ios = app.expo.ios ?? {};
    app.expo.ios.bundleIdentifier = `${config.project.package}.example`;
    app.expo.ios.useCocoaPods = !supportsSwiftPM;

    await fs.writeJSON(path.join(directory, 'app.json'), app, {
      spaces: 2,
    });
  }

  // Sort the deps by name to match behavior of package managers
  // This way the package.json doesn't get updated when installing deps
  for (const field of ['dependencies', 'devDependencies']) {
    if (pkg[field]) {
      pkg[field] = sortObjectKeys(pkg[field]);
    }
  }

  await fs.writeJSON(path.join(directory, 'package.json'), pkg, {
    spaces: 2,
  });

  if (config.example === 'vanilla' && config.project.cpp) {
    const podfile = await fs.readFile(
      path.join(directory, 'ios', 'Podfile'),
      'utf8'
    );

    await fs.writeFile(
      path.join(directory, 'ios', 'Podfile'),
      "ENV['RCT_USE_RN_DEP'] = '1' # Needed to make iOS build work for C++ module\n\n" +
        podfile
    );
  }

  return { spmState };
}
