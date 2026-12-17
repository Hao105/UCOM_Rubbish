import { fileURLToPath } from 'node:url';

const loginScript = fileURLToPath(new URL('./login.js', import.meta.url));

export const LOGIN_NOTICE = `usage reports are waiting for your CMS login. Run: node "${loginScript}"`;
export const NO_API_URL = 'no API URL configured (set apiBaseUrl in ~/.cms-claude-usage/config.json, or CMS_API_BASE_URL)';
