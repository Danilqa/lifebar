import fs from 'node:fs/promises';
import path from 'node:path';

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
  otherFiles: string[] = [],
): Promise<string | null> {
  const folders = searchPath ? searchPath.split(path.delimiter) : [];
  for (const file of [...folders.map(folder => path.resolve(folder, name)), ...otherFiles]) {
    if (await checkIsExecutable(file)) return file;
  }
  return null;
}
