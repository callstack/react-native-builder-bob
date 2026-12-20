import path from 'node:path';
import fs from 'fs-extra';
import kleur from 'kleur';
import ora from 'ora';
import pak from '../package.json' with { type: 'json' };
import {
  FALLBACK_BOB_VERSION,
  FALLBACK_NITRO_MODULES_VERSION,
} from './constants.ts';
import { alignDependencyVersionsWithExampleApp } from './exampleApp/dependencies.ts';
import generateExampleApp from './exampleApp/generateExampleApp.ts';
import { printLocalLibNextSteps, printNonLocalLibNextSteps } from './inform.ts';
import { prompt } from './prompt.ts';
import { applyTemplates, generateTemplateConfiguration } from './template.ts';
import { assertNpxExists } from './utils/assert.ts';
import { configureTools } from './utils/configureTools.ts';
import { createMetadata } from './utils/createMetadata.ts';
import {
  addNitroDependencyToLocalLibrary,
  linkLocalLibrary,
} from './utils/local.ts';
import { determinePackageManager } from './utils/packageManager.ts';
import { resolveNpmPackageVersion } from './utils/resolveNpmPackageVersion.ts';
import { spawn } from './utils/spawn.ts';

const SPM_COMMAND = ['example', 'react-native', 'spm', 'add', '--deintegrate'];

const SPM_SETUP_INFO = `On macOS, run the following in the project folder to finish the setup:\n\n  ${kleur.gray('$')} yarn ${SPM_COMMAND.join(' ')}\n`;

async function create() {
  // Prefetch bob version in background while asking questions
  const bobVersionPromise = resolveNpmPackageVersion(
    'react-native-builder-bob',
    FALLBACK_BOB_VERSION
  );
  const nitroModulesVersionPromise = resolveNpmPackageVersion(
    'react-native-nitro-modules',
    FALLBACK_NITRO_MODULES_VERSION
  );

  await assertNpxExists();

  const answers = await prompt.show({
    name: pak.name,
    version: pak.version,
    description: pak.description,
  });

  if (answers == null) {
    process.exit(0);
  }

  console.log(''); // Empty new line after prompts

  if (answers.directory == null) {
    throw new Error('Missing required option: --directory');
  }

  const bobVersion = await bobVersionPromise;
  const nitroModulesVersion =
    answers.type === 'nitro-module' || answers.type === 'nitro-view'
      ? await nitroModulesVersionPromise
      : undefined;

  const config = generateTemplateConfiguration({
    versions: {
      bob: bobVersion,
      nitro: nitroModulesVersion,
    },
    basename: path.basename(answers.name ?? answers.directory),
    answers,
  });

  const folder = path.resolve(process.cwd(), answers.directory);

  await fs.mkdirp(folder);

  const spinner = ora().start();

  if (config.example != null) {
    spinner.text = 'Generating example app';

    await generateExampleApp({
      root: folder,
      reactNativeVersion: answers.reactNativeVersion,
      config,
    });
  } else {
    if (answers.reactNativeVersion) {
      console.warn(
        `${kleur.yellow(
          '⚠'
        )} Ignoring --react-native-version for library without example app`
      );
    }
  }

  spinner.text = 'Copying files';

  await applyTemplates(answers, config, folder);

  const rootPackageJson = await fs.readJson(path.join(folder, 'package.json'));

  if (!answers.local) {
    spinner.text = 'Configuring tools';

    await configureTools({
      tools: config.tools,
      config,
      root: folder,
      packageJson: rootPackageJson,
    });
  }

  // Align after configuring tools since they also add React Native packages
  if (config.example != null) {
    await alignDependencyVersionsWithExampleApp(rootPackageJson, folder);
  }

  const libraryMetadata = createMetadata(answers);

  rootPackageJson['create-react-native-library'] = libraryMetadata;

  await fs.writeJson(path.join(folder, 'package.json'), rootPackageJson, {
    spaces: 2,
  });

  const printSuccessMessage = () =>
    spinner.succeed(
      `Project created successfully at ${kleur.yellow(
        path.relative(process.cwd(), folder)
      )}!\n`
    );

  if (answers.local) {
    const packageManager = await determinePackageManager();

    let addedNitro = false;

    if (
      config.project.moduleConfig === 'nitro-modules' ||
      config.project.viewConfig === 'nitro-view'
    ) {
      addedNitro = await addNitroDependencyToLocalLibrary(config);
    }

    const linkedLocalLibrary = await linkLocalLibrary(
      config,
      folder,
      packageManager
    );

    printSuccessMessage();

    printLocalLibNextSteps({
      config,
      packageManager,
      linkedLocalLibrary,
      addedNitro,
      folder,
    });
  } else {
    let isInGitRepo = false;
    let initializedGitRepo = false;

    spinner.text = 'Initializing git repository';

    try {
      const signal = AbortSignal.timeout(5000);

      try {
        isInGitRepo =
          (await spawn('git', ['rev-parse', '--is-inside-work-tree'], {
            cwd: folder,
            signal,
          })) === 'true';
      } catch (error) {
        // Ignore errors
      }

      if (!isInGitRepo) {
        await spawn('git', ['init'], { cwd: folder, signal });
        await spawn('git', ['branch', '-M', 'main'], { cwd: folder, signal });

        initializedGitRepo = true;
      }
    } catch (error) {
      spinner.warn('Failed to create git repository');
    }

    // Ensure a yarn.lock file exists in case a parent folder is a Yarn workspace.
    await fs.ensureFile(path.join(folder, 'yarn.lock'));

    const swiftpm =
      config.example === 'vanilla' &&
      (config.project.moduleConfig === 'turbo-modules' ||
        config.project.viewConfig === 'fabric-view');

    let yarn: string | undefined;

    if (answers.install) {
      spinner.start('Installing dependencies');

      const yarnrc = await fs.readFile(
        path.join(folder, '.yarnrc.yml'),
        'utf8'
      );

      const yarnPath = yarnrc.match(/^yarnPath:\s*(.+)$/m)?.[1];

      if (yarnPath == null) {
        throw new Error("Couldn't find 'yarnPath' in '.yarnrc.yml'.");
      }

      yarn = path.join(folder, yarnPath.trim());

      await spawn(process.execPath, [yarn, 'install', '--no-immutable'], {
        cwd: folder,
      });
    }

    if (swiftpm) {
      if (yarn != null && process.platform === 'darwin') {
        spinner.text = 'Setting up Swift Package Manager';

        try {
          await spawn(process.execPath, [yarn, ...SPM_COMMAND], {
            cwd: folder,
          });
        } catch (error) {
          throw new Error(
            `Failed to set up Swift Package Manager.\n\n${SPM_SETUP_INFO}`,
            { cause: error }
          );
        }
      } else {
        spinner.warn('Skipped Swift Package Manager setup');
        spinner.info(SPM_SETUP_INFO);
      }
    }

    if (initializedGitRepo) {
      spinner.start('Creating initial commit');

      try {
        // Git commands can get stuck in some cases,
        // e.g. if git asks for ssh passphrase to sign the commit.
        // We abort them after a timeout so that this doesn't hang forever.
        const signal = AbortSignal.timeout(5000);

        await spawn('git', ['add', '.'], { cwd: folder, signal });

        await spawn(
          'git',
          ['commit', '-m', 'chore: initial commit', '--no-verify'],
          {
            cwd: folder,
            signal,
          }
        );
      } catch (error) {
        spinner.warn('Failed to create initial commit');
      }
    }

    printSuccessMessage();

    printNonLocalLibNextSteps(config);
  }
}

create().catch((e: unknown) => {
  console.log('\n');
  console.log(kleur.red('× An error occurred while creating the project.\n'));
  console.error(e);

  process.exit(1);
});
