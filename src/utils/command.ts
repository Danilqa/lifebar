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
  ...moreFolders: string[]
): Promise<string | null> {
  const folders = searchPath ? searchPath.split(path.delimiter) : [];
  for (const folder of [...folders, ...moreFolders]) {
    const file = path.resolve(folder, name);
    if (await checkIsExecutable(file)) return file;
  }
  return null;
}
