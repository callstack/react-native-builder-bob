import path from 'node:path';
import dedent from 'dedent';
import kleur from 'kleur';
import type { ExampleSpmState } from './exampleApp/generateExampleApp.ts';
import type { TemplateConfiguration } from './template.ts';

export function printNonLocalLibNextSteps(
  config: TemplateConfiguration,
  spmState: ExampleSpmState
) {
  const platforms = {
    ios: { name: 'iOS', color: 'cyan' },
    android: { name: 'Android', color: 'green' },
    ...(config.example === 'expo' || config.tools.includes('vite')
      ? ({ web: { name: 'Web', color: 'blue' } } as const)
      : null),
  } as const;

  let spmSetup = '';

  if (spmState === 'needs-conversion') {
    spmSetup = `

      ${kleur.magenta(
        `Set up ${kleur.bold('Swift Package Manager (SwiftPM)')} for the example app on macOS`
      )}${kleur.gray(':')}

        ${kleur.gray('$')} yarn example react-native spm add --deintegrate

      Make sure CocoaPods (\`pod\`) is on PATH before running the command. Commit the changes so CI and fresh clones use SwiftPM.`;
  } else if (spmState === 'converted') {
    spmSetup = `
        ${kleur.gray('$')} yarn example react-native spm`;
  }

  console.log(
    dedent(`
      ${kleur.magenta(
        `${kleur.bold('Get started')} with the project`
      )}${kleur.gray(':')}

        ${kleur.gray('$')} yarn${spmSetup}
      ${Object.entries(platforms)
        .map(
          ([script, { name, color }]) => `
      ${kleur[color](`Run the example app on ${kleur.bold(name)}`)}${kleur.gray(
        ':'
      )}

        ${kleur.gray('$')} yarn example ${script}`
        )
        .join('\n')}

      ${kleur.yellow(
        `See ${kleur.bold('CONTRIBUTING.md')} for more details. Good luck!`
      )}
    `)
  );
}

export function printLocalLibNextSteps({
  folder,
  config,
  linkedLocalLibrary,
  addedNitro,
  packageManager,
}: {
  folder: string;
  config: TemplateConfiguration;
  linkedLocalLibrary: boolean;
  addedNitro: boolean;
  packageManager: string;
}) {
  const isNitro =
    config.project.moduleConfig === 'nitro-modules' ||
    config.project.viewConfig === 'nitro-view';

  console.log(
    dedent(`
      ${kleur.magenta(
        `${kleur.bold('Get started')} with the project`
      )}${kleur.gray(':')}

      ${
        (linkedLocalLibrary
          ? `- Run ${kleur.blue(
              `${packageManager} install`
            )} to link the library\n`
          : `- Link the library at ${kleur.blue(
              path.relative(process.cwd(), folder)
            )} based on your project setup\n`) +
        (isNitro && !addedNitro
          ? `- Run ${kleur.blue(
              `${packageManager} add react-native-nitro-modules`
            )} and ${kleur.blue(
              `${packageManager} add --dev nitrogen`
            )} to install nitro modules \n`
          : '') +
        (isNitro
          ? `- Run ${kleur.blue(
              `cd ${path.relative(process.cwd(), folder)} && npx nitrogen`
            )} to generate the nitro code \n`
          : '') +
        (config.project.moduleConfig === 'turbo-modules' ||
        config.project.viewConfig === 'fabric-view'
          ? `- Run ${kleur.blue(
              'pod install --project-directory=ios'
            )} if the app uses CocoaPods. If it uses Swift Package Manager (SwiftPM), run ${kleur.blue(
              'npx react-native spm'
            )} (${kleur.blue(
              'npx expo prebuild --platform ios'
            )} in Expo apps) before building in Xcode\n`
          : `- Run ${kleur.blue(
              'pod install --project-directory=ios'
            )} to install dependencies with CocoaPods\n`) +
        `- Run ${kleur.blue('npx react-native run-android')} or ${kleur.blue(
          'npx react-native run-ios'
        )} to build and run the app\n` +
        `- Import from ${kleur.blue(
          config.project.slug
        )} and use it in your app.`
      }

      ${kleur.yellow(`Good luck!`)}
    `)
  );
}

export function printErrorHelp(message: string, error: Error) {
  console.log('\n');

  if (message) {
    console.log(message);
  } else {
    console.log(
      `An unknown error occurred. See ${kleur.blue('--help')} for usage guide.`
    );
  }

  if (error) {
    console.log('\n');

    throw error;
  }
}
