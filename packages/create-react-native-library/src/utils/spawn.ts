import crossSpawn from 'cross-spawn';

export const spawn = async (...args: Parameters<typeof crossSpawn>) => {
  return new Promise<string>((resolve, reject) => {
    const child = crossSpawn(...args);

    let stdout = '';
    let stderr = '';

    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (data: string) => {
      stdout += data;
    });

    child.stderr?.setEncoding('utf8');
    child.stderr?.on('data', (data: string) => {
      stderr += data;
    });

    child.once('error', reject);
    child.once('close', (code, signal) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        const command = [args[0], ...(args[1] ?? [])].join(' ');
        const reason =
          signal == null ? `exit code ${String(code)}` : `signal ${signal}`;

        const output = [stderr.trim(), stdout.trim()]
          .filter(Boolean)
          .join('\n');

        reject(
          new Error(output || `Command '${command}' failed with ${reason}.`)
        );
      }
    });
  });
};
