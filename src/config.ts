import os from 'node:os';
import path from 'node:path';

export function getClaudeStateFile(env: NodeJS.ProcessEnv): string {
  return path.join(env['CLAUDE_CONFIG_DIR'] || os.homedir(), '.claude.json');
}
