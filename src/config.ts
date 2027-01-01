import os from 'node:os';
import path from 'node:path';

export const CHATGPT_APP_FOLDER =
  '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS';

export function getClaudeStateFile(env: NodeJS.ProcessEnv): string {
  return path.join(env['CLAUDE_CONFIG_DIR'] || os.homedir(), '.claude.json');
}
