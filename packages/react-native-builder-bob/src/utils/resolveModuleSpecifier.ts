import fs from 'node:fs';
import path from 'node:path';

const SUPPORTED_PLATFORMS = [
  'native',
  'android',
  'ios',
  'windows',
  'macos',
  'visionos',
  'web',
  'tv',
  'android.tv',
  'ios.tv',
];

export const SOURCE_EXTENSIONS = ['ts', 'tsx', 'js', 'jsx'];

type Extension = {
  source: string;
  output: string;
};

type ExplicitExtension = { source: string } & (
  | { output: string }
  | { emitted: Extension[] }
);

type Options = {
  filepath: string;
  specifier: string;
  extensions: Extension[];
  explicitExtensions?: ExplicitExtension[];
  platforms?: string[];
};

const isFile = (filename: string): boolean =>
  fs.lstatSync(filename, { throwIfNoEntry: false })?.isFile() ?? false;

const isDirectory = (filename: string): boolean =>
  fs.lstatSync(filename, { throwIfNoEntry: false })?.isDirectory() ?? false;

const hasPlatformFile = (
  filename: string,
  extensions: Extension[],
  platforms: string[]
) =>
  platforms.some((platform) =>
    extensions.some(({ source }) => isFile(`${filename}.${platform}.${source}`))
  );

const getOutputExtension = (filename: string, extensions: Extension[]) =>
  extensions.find(({ source }) => isFile(`${filename}.${source}`))?.output;

export const resolveModuleSpecifier = ({
  filepath,
  specifier,
  extensions,
  explicitExtensions = [],
  platforms = SUPPORTED_PLATFORMS,
}: Options) => {
  if (!specifier.startsWith('.')) {
    return specifier;
  }

  const filename = path.resolve(path.dirname(filepath), specifier);
  const explicitExtension = explicitExtensions.find(({ source }) =>
    filename.endsWith(`.${source}`)
  );

  if (explicitExtension) {
    let output: string | undefined;

    if ('emitted' in explicitExtension) {
      // An explicit extension already opts out of bundler platform resolution,
      // so rewrite to the emitted file regardless of platform-specific variants
      output = getOutputExtension(
        filename.slice(0, -(explicitExtension.source.length + 1)),
        explicitExtension.emitted
      );
    } else if (isFile(filename)) {
      output = explicitExtension.output;
    }

    if (output) {
      return specifier.slice(0, -explicitExtension.source.length) + output;
    }

    return specifier;
  }

  // Metro resolves a trailing slash as a directory without checking for files
  if (!specifier.endsWith('/')) {
    if (hasPlatformFile(filename, extensions, platforms)) {
      return specifier;
    }

    const extension = getOutputExtension(filename, extensions);

    if (extension) {
      return `${specifier}.${extension}`;
    }
  }

  if (isDirectory(filename)) {
    const index = path.join(filename, 'index');
    const indexExtension = getOutputExtension(index, extensions);

    if (indexExtension && !hasPlatformFile(index, extensions, platforms)) {
      // Directory imports need to point to the emitted index file in JS and declarations
      return specifier.replace(/\/?$/, `/index.${indexExtension}`);
    }
  }

  return specifier;
};
