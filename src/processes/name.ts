import path from 'node:path';
import { dropControlCharacters } from '../utils/ansi';

const OUTERMOST_APP = /\/([^/]+)\.app\//;
const DETAILS = /: | -/;
const BRACKETS = /^\((.+)\)$/;

export function getProcessName(title: string): string {
  const [command = ''] = dropControlCharacters(title).trim().replace(BRACKETS, '$1').split(DETAILS);
  const isPath = command.startsWith('/');
  const app = isPath ? OUTERMOST_APP.exec(command)?.[1] : undefined;
  if (app !== undefined) return app;
  const [firstWord = ''] = command.split(' ');
  return path
    .basename(isPath ? command : firstWord)
    .replace(/^-|:$/g, '')
    .replace(/\.exe$/, '');
}
