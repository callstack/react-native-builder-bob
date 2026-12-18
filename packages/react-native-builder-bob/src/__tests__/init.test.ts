import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { mkdtemp, outputFile, readFile, remove, writeJSON } from 'fs-extra';
import { stdin } from 'mock-stdin';
import { init } from '../init.ts';
import { spawn } from '../utils/spawn.ts';

vi.mock('../../package.json', () => ({
  default: {
    name: 'react-native-builder-bob',
    version: '0.5.0',
  },
}));

let io: ReturnType<typeof stdin> | undefined;

const cwd = process.cwd();
let root: string;

const enter = '\x0D';

const waitFor = async (callback: () => void) => {
  const interval = 10;

  let timeout = 50;

  return new Promise((resolve, reject) => {
    const intervalId = setInterval(() => {
      try {
        callback();
        clearInterval(intervalId);
        resolve(undefined);
      } catch (error) {
        if (timeout <= 0) {
          clearInterval(intervalId);
          // oxlint-disable-next-line typescript/prefer-promise-reject-errors
          reject(error);
        }

        timeout -= interval;
      }
    }, interval);
  });
};

beforeEach(async () => {
  io = stdin();

  root = await mkdtemp(join(tmpdir(), 'bob-init-'));

  await writeJSON(join(root, 'package.json'), {
    name: 'library',
    version: '1.0.0',
  });

  await outputFile(join(root, 'src/index.ts'), "export default 'hello world';");
});

afterEach(async () => {
  io?.restore();
  vi.restoreAllMocks();
  process.chdir(cwd);
  await remove(root);
});

const initialize = async () => {
  const writeMock = vi
    .spyOn(process.stdout, 'write')
    .mockImplementation(() => true);

  process.chdir(root);

  const run = async () => {
    await waitFor(() => {
      const lastCall = writeMock.mock.lastCall;

      if (lastCall == null) {
        throw new Error('No output');
      }

      if (/The working directory is not clean/.test(String(lastCall[0]))) {
        io?.send('y');
      }
    });

    await waitFor(() => {
      expect(writeMock).toHaveBeenLastCalledWith(
        expect.stringMatching('Where are your source files?')
      );
    });

    io?.send(enter);

    await waitFor(() => {
      expect(writeMock).toHaveBeenLastCalledWith(
        expect.stringMatching('Where do you want to generate the output files?')
      );
    });

    io?.send(enter);

    await waitFor(() => {
      expect(writeMock).toHaveBeenLastCalledWith(
        expect.stringMatching('Which targets do you want to build?')
      );
    });

    io?.send(enter);

    await waitFor(() => {
      expect(writeMock).toHaveBeenLastCalledWith(
        expect.stringMatching(
          "You have enabled 'typescript' compilation, but we couldn't find a 'tsconfig.json' in project root"
        )
      );
    });

    io?.send(enter);
  };

  await Promise.all([run(), init()]);

  expect(writeMock).toHaveBeenLastCalledWith(
    expect.stringMatching('configured successfully!')
  );
};

test('initializes the configuration', async () => {
  await initialize();

  expect(await readFile(join(root, 'package.json'), 'utf8')).toMatchSnapshot(
    'package.json'
  );

  expect(await readFile(join(root, 'tsconfig.json'), 'utf8')).toMatchSnapshot(
    'tsconfig.json'
  );
});

test('type checks the project with the generated TypeScript configuration', async () => {
  await initialize();

  const tsc = fileURLToPath(
    new URL('bin/tsc', import.meta.resolve('typescript/package.json'))
  );

  await expect(spawn(tsc, ['--noEmit'], { cwd: root })).resolves.toBe('');
});
