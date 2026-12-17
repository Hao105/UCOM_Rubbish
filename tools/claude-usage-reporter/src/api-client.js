// HTTP calls to the CMS API. No retry here: retry queue is ticket #21.

export async function submitBatch({ apiBaseUrl, accessToken, batch }) {
  const res = await fetch(`${trimSlash(apiBaseUrl)}/api/token-usage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(batch),
  });
  return { status: res.status, body: await readJson(res) };
}

// Returns { accessToken, userId, userName }. The password is only sent in the body
// and is never returned, stored or logged by this module.
export async function login({ apiBaseUrl, userId, password }) {
  const res = await fetch(`${trimSlash(apiBaseUrl)}/api/Auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ userId, password }),
  });
  if (!res.ok) throw new Error(`login failed with status ${res.status}`);
  const body = await res.json();
  return { accessToken: body.accessToken, userId: body.userId, userName: body.userName };
}

function trimSlash(url) {
  return url.replace(/\/+$/, '');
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
