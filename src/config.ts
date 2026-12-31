import os from 'node:os';
import path from 'node:path';

export function getClaudeStateFile(env: NodeJS.ProcessEnv): string {
  const configFolder = env['CLAUDE_CONFIG_DIR'];
  return path.join(configFolder ? configFolder : os.homedir(), '.claude.json');
}
