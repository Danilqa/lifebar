import path from 'node:path';

const OUTERMOST_APP = /\/([^/]+)\.app\//;
const CONTROL_CHARACTERS = /\p{C}/gu;
const DETAILS = /: | --/;
const BRACKETS = /^\((.+)\)$/;

export function getProcessName(title: string): string {
  const [command = ''] = title
    .replace(CONTROL_CHARACTERS, '')
    .trim()
    .replace(BRACKETS, '$1')
    .split(DETAILS);
  const isPath = command.startsWith('/');
  const app = isPath ? OUTERMOST_APP.exec(command)?.[1] : undefined;
  if (app !== undefined) return app;
  const [firstWord = ''] = command.split(' ');
  const name = path
    .basename(isPath ? command : firstWord)
    .replace(/^-|:$/g, '')
    .replace(/\.exe$/, '');
  return name === '' ? command : name;
}
