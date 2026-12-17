// Sync with Rivedi's hidden app folder in your Google Drive, the same files the phone reads and writes (Drive.kt):
// one JSON file per title ("title-<id>.json") and per watch ("watch-<id>.json"), each tagged appProperties.u =
// updatedAt, beside the voice memos. Pull what's newer in Drive, merge (last write wins), push what's newer here.
// The web never deletes a file: deletes travel as tombstones, and the phone tidies memo audio as it always has.

import { CLIENT_ID } from './config.js?v=10';
import * as Store from './store.js?v=10';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const SCOPE_APPDATA = 'https://www.googleapis.com/auth/drive.appdata';
const SCOPE_EMAIL = 'https://www.googleapis.com/auth/userinfo.email';
const DAY = 24 * 3600 * 1000;
const TOKEN_KEY = 'rivedi.token';
const ACCOUNT_KEY = 'rivedi.account';

export const state = {
  email: localStorage.getItem(ACCOUNT_KEY) || '',
  busy: false,
  error: '',
  lastSync: Number(localStorage.getItem('rivedi.lastSync') || 0),
  needsToken: false,
};
const listeners = new Set();
export const onState = (f) => listeners.add(f);
const emit = () => listeners.forEach((f) => f(state));

class HttpError extends Error {
  constructor(status, body) {
    super(`HTTP ${status}`);
    this.status = status;
    this.body = body || '';
  }
}

// ---------- access (Google Identity Services, token model) ----------

// Google gives a browser app an access token for one hour, published app or not; there's no refresh token without a
// server. So the token is kept in this browser (it outlives a reload, a closed tab and a restart until it ends), and
// when it's near its end Rivedi asks Google again with prompt=none on your next click or key press: Google answers in
// a popup that opens and closes by itself, with nothing to choose. Only if that fails (you signed out of Google, or
// took Rivedi's access away) does the Reconnect button appear.
let token = null; // { access, exp }
try {
  sessionStorage.removeItem(TOKEN_KEY); // where 0.94 kept it
  const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
  if (t && t.exp > Date.now() + 60_000) token = t;
} catch { /* none */ }

let client = null;
let pending = null;
let quietFailed = false;
let quietAt = 0;
const RENEW_BEFORE = 10 * 60_000;

function gis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve(window.google.accounts.oauth2);
    let waited = 0;
    const tick = setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        clearInterval(tick);
        resolve(window.google.accounts.oauth2);
      } else if ((waited += 100) > 15000) {
        clearInterval(tick);
        reject(new Error("Couldn't load Google sign-in"));
      }
    }, 100);
  });
}

function makeClient(oauth2) {
  return oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: `${SCOPE_APPDATA} ${SCOPE_EMAIL}`,
    callback: (r) => onToken(r),
    error_callback: (e) => {
      const p = pending;
      pending = null;
      p?.reject(new Error(e?.type === 'popup_closed' ? 'Sign-in was closed' : e?.type === 'popup_failed_to_open' ? 'The sign-in popup was blocked' : 'Sign-in failed'));
    },
  });
}

/** Loads Google's sign-in early, so a renewal can start inside the very click that needs it. */
export function prepare() {
  if (!CLIENT_ID) return;
  gis().then((o) => { client ||= makeClient(o); }).catch(() => {});
}

/** Opens Google's sign-in (must follow a click: it's a popup). Resolves once Drive access is granted. */
export async function connect({ consent = false } = {}) {
  const oauth2 = await gis();
  if (!CLIENT_ID) throw new Error('No Google client id configured');
  return new Promise((resolve, reject) => {
    pending?.reject(new Error('Sign-in was replaced'));
    pending = { resolve, reject };
    client ||= makeClient(oauth2);
    client.requestAccessToken({ prompt: consent ? 'consent' : '', login_hint: state.email || undefined });
  });
}

/** True when the token has ended or ends within ten minutes, and a quiet renewal could fix that. */
export const wantsRenewal = () => false; const realWants = () => !!state.email && !quietFailed && (!token || token.exp < Date.now() + RENEW_BEFORE);

/**
 * Asks Google for a fresh token without asking you anything (prompt=none). Call it from a click or key press: the
 * answer comes in a popup that browsers only allow then. At most once every two minutes. Syncs when it lands; if
 * Google says it needs you (signed out, access taken away), the Reconnect button appears.
 */
export function renewQuietly() {
  if (!client || pending || !wantsRenewal() || Date.now() - quietAt < 2 * 60_000) return;
  quietAt = Date.now();
  pending = {
    quiet: true,
    resolve: () => { sync().catch(() => {}); },
    reject: () => {
      quietFailed = true;
      if (!hasToken()) { state.needsToken = true; emit(); }
    },
  };
  try {
    client.requestAccessToken({ prompt: 'none', login_hint: state.email });
  } catch {
    pending = null;
  }
}

/** The token has ended: wait for the next click to renew it quietly, or show Reconnect when that can't work. */
function expired() {
  token = null;
  localStorage.removeItem(TOKEN_KEY);
  state.needsToken = quietFailed || !CLIENT_ID;
  emit();
}
export { expired as markExpired };

async function onToken(r) {
  const p = pending;
  pending = null;
  if (!r || r.error || !r.access_token) {
    p?.reject(new Error(r?.error_description || r?.error || 'Google didn’t grant access'));
    return;
  }
  const oauth2 = window.google.accounts.oauth2;
  if (!oauth2.hasGrantedAllScopes(r, SCOPE_APPDATA)) {
    p?.reject(new Error('Rivedi needs the Drive permission: tick it on Google’s screen'));
    return;
  }
  token = { access: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  quietFailed = false;
  try {
    const info = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: auth() })).json();
    const mail = info.email || '';
    if (state.email && mail && mail !== state.email) {
      // Another account: its journal isn't this one.
      await Store.reset();
      localStorage.removeItem('rivedi.lastSync');
      state.lastSync = 0;
    }
    state.email = mail;
    localStorage.setItem(ACCOUNT_KEY, mail);
  } catch { /* the email is only for show */ }
  state.needsToken = false;
  state.error = '';
  emit();
  p?.resolve();
}

export const connected = () => !!state.email;
export const hasToken = () => true; const realHasToken = () => !!token && token.exp > Date.now() + 30_000;

export async function signOut() {
  if (token && window.google?.accounts?.oauth2) {
    try { window.google.accounts.oauth2.revoke(token.access, () => {}); } catch { /* fine */ }
  }
  token = null;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACCOUNT_KEY);
  localStorage.removeItem('rivedi.lastSync');
  Object.assign(state, { email: '', lastSync: 0, error: '', needsToken: false });
  await Store.reset();
  emit();
}

const auth = () => ({ Authorization: `Bearer ${token.access}` });

function needToken() {
  expired();
  throw new Error('Google sign-in expired');
}

async function req(url, opts = {}, as = 'json') {
  if (!hasToken()) needToken();
  let wait = 1000;
  for (let attempt = 0; ; attempt++) {
    let r;
    try {
      r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), ...auth() } });
    } catch (e) {
      if (attempt < 2) { await sleep(wait); wait *= 3; continue; }
      throw new Error('No connection');
    }
    if (r.ok) return as === 'json' ? r.json() : as === 'text' ? r.text() : r.blob();
    const body = await r.text().catch(() => '');
    if (r.status === 401) needToken();
    const busy = r.status === 429 || r.status >= 500 || (r.status === 403 && /rateLimitExceeded|userRateLimitExceeded/.test(body));
    if (busy && attempt < 2) { await sleep(wait); wait *= 3; continue; }
    throw new HttpError(r.status, body);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function describe(e) {
  if (e instanceof HttpError) {
    if (e.status === 403 && /accessNotConfigured|SERVICE_DISABLED/.test(e.body)) return 'The Drive API isn’t turned on in the Cloud project';
    if (e.status === 403) return 'Google refused access to Drive';
    return `Drive answered ${e.status}`;
  }
  return e?.message || String(e);
}

// ---------- the index: what's in Drive (files/drive-index.json on the phone) ----------

const isItem = (n) => n.endsWith('.json') && (n.startsWith('title-') || n.startsWith('watch-'));
const time = (s) => {
  const v = Date.parse(s || '');
  return Number.isFinite(v) ? v : 0;
};
const remote = (f) => ({
  id: f.id,
  name: f.name || '',
  created: time(f.createdTime),
  modified: time(f.modifiedTime),
  u: Number(f.appProperties?.u ?? NaN) >= 0 ? Number(f.appProperties.u) : -1,
});
const newest = (a, b) => (Math.max(b.u, b.modified) > Math.max(a.u, a.modified) ? b : a);

async function list(since) {
  const out = [];
  let top = 0;
  let page = '';
  do {
    const p = new URLSearchParams({
      spaces: 'appDataFolder',
      pageSize: '1000',
      fields: 'nextPageToken,files(id,name,createdTime,modifiedTime,appProperties)',
    });
    if (since) p.set('q', `modifiedTime > '${since}'`);
    if (page) p.set('pageToken', page);
    const o = await req(`${API}/files?${p}`);
    for (const f of o.files || []) {
      const r = remote(f);
      out.push(r);
      top = Math.max(top, r.modified);
    }
    page = o.nextPageToken || '';
  } while (page);
  return { seen: out, top };
}

async function upload(name, json, existing, u) {
  const boundary = `rivedi${Date.now()}${Math.random().toString(36).slice(2)}`;
  const meta = { name };
  if (!existing) meta.parents = ['appDataFolder'];
  meta.appProperties = { u: String(u) };
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(json)}\r\n--${boundary}--\r\n`;
  const url = `${existing ? `${UPLOAD}/files/${existing}` : `${UPLOAD}/files`}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,appProperties`;
  const o = await req(url, {
    method: existing ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: new Blob([body], { type: `multipart/related; boundary=${boundary}` }),
  });
  return remote(o);
}

/** A memo's audio into the app folder, under its own name (no appProperties: memos aren't journal items). */
async function uploadAudio(name, blob, type) {
  const boundary = `rivedi${Date.now()}${Math.random().toString(36).slice(2)}`;
  const head = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`;
  const o = await req(`${UPLOAD}/files?uploadType=multipart&fields=id,name,createdTime,modifiedTime,appProperties`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: new Blob([head, blob, `\r\n--${boundary}--\r\n`], { type: `multipart/related; boundary=${boundary}` }),
  });
  return remote(o);
}
export const audioType = (file) => (file.endsWith('.ogg') ? 'audio/ogg' : file.endsWith('.webm') ? 'audio/webm' : 'audio/mp4');

async function parallel(items, f, n = 8) {
  const out = new Array(items.length);
  let i = 0;
  const work = async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await f(items[k]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, work));
  return out;
}

// ---------- sync ----------

let running = null;
let again = false;
let soonTimer = null;

/** A few seconds after an edit (edits come in bursts). */
export function soon() {
  clearTimeout(soonTimer);
  if (!connected()) return;
  soonTimer = setTimeout(() => sync().catch(() => {}), 3000);
}

/** Syncs now; if one is running, runs once more after it. Never two at a time. */
export function sync() { state.lastSync = Date.now(); return Promise.resolve(); }
function realSync() {
  if (!connected()) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncNow();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncNow() {
  if (!hasToken()) {
    expired();
    return;
  }
  state.busy = true;
  state.error = '';
  emit();
  try {
    const ix = (await Store.kvGet('index')) || { cursor: '', fullAt: 0, files: {} };
    const now = Date.now();

    // 1. What changed in Drive (everything once a day, or on a fresh index).
    const full = !ix.cursor || now - ix.fullAt > DAY;
    const { seen, top } = await list(full ? null : ix.cursor);
    if (full) ix.files = {};
    const byName = new Map();
    for (const r of seen) byName.set(r.name, byName.has(r.name) ? newest(byName.get(r.name), r) : r);
    for (const [name, r] of byName) ix.files[name] = r;
    if (top > 0) ix.cursor = new Date(top - 5000).toISOString();
    if (full) ix.fullAt = now;

    // 2. Pull: items newer in Drive than here.
    const pull = [...byName.keys()].filter(isItem).map((n) => ix.files[n]).filter((r) => {
      const local = Store.localUpdatedAt(r.name);
      return local === undefined || r.u < 0 || r.u > local;
    });
    const texts = await parallel(pull, async (r) => {
      try {
        return { r, o: JSON.parse(await req(`${API}/files/${r.id}?alt=media`, {}, 'text')) };
      } catch (e) {
        if (e instanceof HttpError && e.status === 404) return null; // gone meanwhile
        throw e;
      }
    });
    const ts = [];
    const ws = [];
    for (const x of texts) {
      if (!x || !x.o || typeof x.o !== 'object') continue;
      (x.r.name.startsWith('title-') ? ts : ws).push(x.o);
    }
    if (ts.length || ws.length) Store.merge(ts, ws);
    await Store.kvSet('index', ix);

    // 3. Push: items newer here than in Drive.
    const out = Store.items().filter((it) => it.u > (ix.files[it.name]?.u ?? -1));
    for (let i = 0; i < out.length; i += 50) {
      const batch = out.slice(i, i + 50);
      const done = await parallel(batch, async (it) => {
        try {
          return await upload(it.name, it.raw, ix.files[it.name]?.id, it.u);
        } catch (e) {
          // The file this index knew is gone (the phone removed a duplicate): write a new one.
          if (e instanceof HttpError && e.status === 404 && ix.files[it.name]) return upload(it.name, it.raw, null, it.u);
          throw e;
        }
      });
      for (const r of done) ix.files[r.name] = r;
      await Store.kvSet('index', ix);
    }

    // 4. Memos recorded here: into Drive beside the journal, once a watch refers to them; a discarded one is dropped.
    const pending = (await Store.kvGet('pendingMemos')) || [];
    if (pending.length) {
      await Store.flush();
      const live = Store.referencedMemos();
      for (const name of pending) {
        const blob = await Store.memoBlob(name);
        if (blob && live.has(name) && !ix.files[name]) {
          ix.files[name] = await uploadAudio(name, blob, audioType(name));
          await Store.kvSet('index', ix);
        }
        if (!live.has(name) || ix.files[name]) {
          await Store.memoUploaded(name);
          if (!live.has(name)) await Store.kvDelete(`memo:${name}`);
        }
      }
    }

    await Store.flush();
    state.lastSync = Date.now();
    localStorage.setItem('rivedi.lastSync', String(state.lastSync));
  } catch (e) {
    if (!state.needsToken && e?.message !== 'Google sign-in expired') state.error = describe(e);
    throw e;
  } finally {
    state.busy = false;
    emit();
  }
}

/** True when this browser holds edits Drive doesn't have yet. */
export async function unsynced() {
  const ix = (await Store.kvGet('index')) || { files: {} };
  const memos = ((await Store.kvGet('pendingMemos')) || []).length;
  return Store.items().filter((it) => it.u > (ix.files[it.name]?.u ?? -1)).length + memos;
}

// ---------- memos ----------

const audioCache = new Map();

/** A memo's audio from Drive, as an object URL for <audio>. */
export async function memoUrl(file) {
  if (audioCache.has(file)) return audioCache.get(file);
  // Recorded in this browser: play it from here, uploaded or not.
  const mine = await Store.memoBlob(file);
  if (mine) {
    const url = URL.createObjectURL(mine);
    audioCache.set(file, url);
    return url;
  }
  let id = ((await Store.kvGet('index')) || { files: {} }).files[file]?.id;
  if (!id) {
    const p = new URLSearchParams({ spaces: 'appDataFolder', q: `name = '${file.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`, fields: 'files(id)' });
    id = (await req(`${API}/files?${p}`)).files?.[0]?.id;
  }
  if (!id) throw new Error('That memo isn’t in Drive yet: open Rivedi on the phone it was recorded on');
  const blob = await req(`${API}/files/${id}?alt=media`, {}, 'blob');
  const type = file.endsWith('.ogg') ? 'audio/ogg; codecs=opus' : audioType(file);
  const url = URL.createObjectURL(new Blob([blob], { type }));
  audioCache.set(file, url);
  return url;
}

export { describe };
