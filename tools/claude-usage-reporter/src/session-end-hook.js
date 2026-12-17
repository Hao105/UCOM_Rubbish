// Claude Code SessionEnd hook entry point.
// Register in the user's settings (not in this repo): a SessionEnd command that runs
//   node <path-to>/tools/claude-usage-reporter/src/session-end-hook.js
// The hook input arrives on stdin as JSON. Exit 0 on success or no usage; 1 on error.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { runSessionEnd } from './session-end.js';
import { resolveProjectRoot } from './project-root.js';
import { defaultConfigPath, defaultLogPath, defaultQueuePath, readConfig, readQueue, writeConfig, writeQueue, appendLog } from './config-store.js';
import { promptCredentials, openTerminal } from './login-prompt.js';

export function defaultDeps() {
  return {
    readTranscript: (path) => readFileSync(path, 'utf8'),
    resolveRoot: (cwd) => resolveProjectRoot(cwd),
    loadConfig: () => {
      const stored = readConfig(defaultConfigPath());
      const override = process.env.CMS_API_BASE_URL;
      return override ? { ...stored, apiBaseUrl: override } : stored;
    },
    saveConfig: (config) => {
      const path = defaultConfigPath();
      writeConfig(path, { ...readConfig(path), userId: config.userId, accessToken: config.accessToken });
    },
    loadQueue: () => readQueue(defaultQueuePath()),
    saveQueue: (queue) => writeQueue(defaultQueuePath(), queue),
    appendLog: (line) => appendLog(defaultLogPath(), line),
    promptCredentials: async (defaultUserId) => {
      const term = openTerminal();
      if (!term) return null;
      try {
        return await promptCredentials({ input: term.input, output: term.output, defaultUserId });
      } finally {
        term.input.destroy();
        term.output.end();
      }
    },
    log: (msg) => process.stderr.write(`${msg}\n`),
  };
}

async function main() {
  const raw = readFileSync(0, 'utf8');
  const deps = defaultDeps();
  if (!deps.loadConfig().apiBaseUrl) {
    deps.log('claude-usage-reporter: no API URL configured (set CMS_API_BASE_URL or config apiBaseUrl)');
    return 1;
  }
  try {
    const result = await runSessionEnd(raw, deps);
    if (result.error) {
      deps.log(`claude-usage-reporter: ${result.error}`);
      return 1;
    }
    return 0;
  } catch (err) {
    deps.log(`claude-usage-reporter: ${err.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
