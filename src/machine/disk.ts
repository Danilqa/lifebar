import fs from 'node:fs/promises';

export async function readDiskFreeBytes(): Promise<number> {
  const { bavail, bsize } = await fs.statfs('/');
  return bavail * bsize;
}
