// Manual login: node src/login.js. Same prompt and login call the hook uses on 401.
// Stores only the new token and user id in the user-level config file.
import { pathToFileURL } from 'node:url';
import { defaultDeps } from './session-end-hook.js';
import { login } from './api-client.js';

export async function runLogin(deps) {
  const config = deps.loadConfig();
  if (!config.apiBaseUrl) return { ok: false, message: 'no API URL configured (set CMS_API_BASE_URL or config apiBaseUrl)' };
  const credentials = await deps.promptCredentials(config.userId);
  if (!credentials) return { ok: false, message: 'no terminal available for the login prompt' };
  try {
    const token = await login({ apiBaseUrl: config.apiBaseUrl, userId: credentials.userId, password: credentials.password });
    deps.saveConfig({ ...config, userId: token.userId, accessToken: token.accessToken });
    return { ok: true, message: `logged in as ${token.userName ?? token.userId}` };
  } catch {
    return { ok: false, message: 'login failed: check the user id and password' };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runLogin(defaultDeps());
  (result.ok ? process.stdout : process.stderr).write(`${result.message}\n`);
  process.exitCode = result.ok ? 0 : 1;
}
