import fs from 'node:fs';
import { makeClaudeSource } from './claude/source';
import { makeCodexSource } from './codex/source';
import { CHATGPT_APP_FOLDER, getClaudeStateFile } from './config';
import type { UsageSource } from './usage/types';
import { findCommand } from './utils/command';

export async function findUsageSources(env: NodeJS.ProcessEnv): Promise<UsageSource[]> {
  const { PATH: searchPath } = env;
  const stateFile = getClaudeStateFile(env);
  const claude = fs.existsSync(stateFile) ? await findCommand('claude', searchPath) : null;
  const codex = await findCommand('codex', searchPath, CHATGPT_APP_FOLDER);
  return [
    ...(claude === null ? [] : [makeClaudeSource(claude, stateFile)]),
    ...(codex === null ? [] : [makeCodexSource(codex)]),
  ];
}
