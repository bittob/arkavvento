import { apiBase } from './config.js';

export const $ = id => document.getElementById(id);
export const sessionKey = 'arkavvento.session.v1';
let inMemorySession = null;

export function putText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function message(node, text, error = false) {
  putText(node, text);
  node.classList.toggle('error', error);
}

export function getSession() {
  try {
    const saved = localStorage.getItem(sessionKey);
    if (saved) return saved;
  } catch { /* try the current tab */ }
  try { return sessionStorage.getItem(sessionKey) ?? inMemorySession; } catch { return inMemorySession; }
}

export function storeSession(token) {
  inMemorySession = null;
  const update = storage => token ? storage.setItem(sessionKey, token) : storage.removeItem(sessionKey);
  try {
    update(localStorage);
    try { sessionStorage.removeItem(sessionKey); } catch { /* no secondary storage */ }
    return;
  } catch { /* try the current tab */ }
  try { update(sessionStorage); } catch { inMemorySession = token; }
}

export async function api(path, { method = 'GET', body, session } = {}) {
  if (!apiBase) throw new Error('Il collegamento al server non è ancora configurato.');
  const headers = {};
  if (session) headers.Authorization = `Bearer ${session}`;
  if (body) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(`${apiBase}/api${path}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit', signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error('Il server non risponde. Riprova tra poco.');
  }
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Richiesta non riuscita.'), { status: response.status });
  return data;
}
