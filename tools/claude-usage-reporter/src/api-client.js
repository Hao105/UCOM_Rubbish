// HTTP calls to the CMS API. One attempt per call: flush-queue.js decides what stays queued.

// Bounds each call, so a hung server cannot keep the background sender (and its lock) alive.
const TIMEOUT_MS = 30_000;

// Throws on a network error or timeout; every HTTP status is returned.
export async function submitBatch({ apiBaseUrl, accessToken, batch }) {
  const res = await post(apiBaseUrl, '/api/token-usage', batch, { authorization: `Bearer ${accessToken}` });
  return { status: res.status, body: await readJson(res) };
}

// Returns { accessToken, userId, userName }. The password is only sent in the body
// and is never returned, stored or logged by this module. An HTTP failure throws an error with `status`.
export async function login({ apiBaseUrl, userId, password }) {
  const res = await post(apiBaseUrl, '/api/Auth/login', { userId, password });
  if (!res.ok) throw Object.assign(new Error(`login failed with status ${res.status}`), { status: res.status });
  const body = await res.json();
  return { accessToken: body.accessToken, userId: body.userId, userName: body.userName };
}

function post(apiBaseUrl, path, body, headers = {}) {
  return fetch(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    // Following a 301/302 would repeat the POST as a GET, and its 200 would look like an accepted batch.
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function readJson(res) {
  const text = await res.text();
  if (text === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
