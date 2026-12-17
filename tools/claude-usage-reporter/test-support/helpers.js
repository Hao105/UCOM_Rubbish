import http from 'node:http';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reporterPaths } from '../src/config-store.js';

// Fake CMS API on loopback. `respond(request, n)` returns { status, json, headers } for the nth request, or a promise of it.
export function fakeApi(respond) {
  const seen = [];
  const server = http.createServer((req, res) => {
    let text = '';
    req.on('data', (c) => (text += c));
    req.on('end', async () => {
      const request = { method: req.method, url: req.url, headers: req.headers, body: text ? JSON.parse(text) : null };
      seen.push(request);
      const { status, json, headers } = await respond(request, seen.length);
      res.writeHead(status, { 'content-type': 'application/json', ...headers });
      res.end(json === undefined ? '' : JSON.stringify(json));
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({
        seen,
        sessions: () => seen.filter((r) => r.url === '/api/token-usage').map((r) => r.body.sessionId),
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        close: () => {
          server.close();
          server.closeAllConnections();
        },
      }),
    ),
  );
}

// Reporter files in a fresh temporary directory, never the real home directory.
export const tempPaths = () => reporterPaths(mkdtempSync(join(tmpdir(), 'reporter-')));

export const logText = (paths) => (existsSync(paths.log) ? readFileSync(paths.log, 'utf8') : '');

// Everything the reporter stored, except the config file, which is the one place the token belongs.
export function storedText(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name !== 'config.json')
    .map((e) => readFileSync(join(e.parentPath, e.name), 'utf8'))
    .join('\n');
}

export const batchOf = (sessionId, inputTokens = 1) => ({
  sessionId,
  rows: [{ usageDate: '2026-12-18', project: 'my-app', model: 'model-a', longPrompt: false, inputTokens, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0, outputTokens: 1 }],
});
