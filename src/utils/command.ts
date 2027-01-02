import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const GIVE_UP_MS = 5000;
const MOST_BYTES = 16 * 1024 ** 2;

export async function readOutput(
  command: string,
  args: string[] = [],
  signal?: AbortSignal,
): Promise<string> {
  // In the C locale, usual over ssh, ps garbles every name that is not ASCII.
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8' };
  const options = { env, timeout: GIVE_UP_MS, maxBuffer: MOST_BYTES, signal };
  return (await run(command, args, options)).stdout;
}

async function checkIsExecutable(file: string): Promise<boolean> {
  try {
    await fs.access(file, fs.constants.X_OK);
    return (await fs.stat(file)).isFile();
  } catch {
    return false;
  }
}

export async function findCommand(
  name: string,
  searchPath: string | undefined,
  ...moreFolders: string[]
): Promise<string | null> {
  const folders = searchPath ? searchPath.split(path.delimiter) : [];
  for (const folder of [...folders, ...moreFolders]) {
    const file = path.resolve(folder, name);
    if (await checkIsExecutable(file)) return file;
  }
  return null;
}
