// The journal in this browser: raw JSON per item (as in Drive), normalised views, the same writes as Store.kt,
// cached in IndexedDB so the site opens instantly and edits made offline wait for the next sync.

import {
  readTitle, readWatch, patchTitle, patchWatch, patchWatchRaw, newTitleJson, newWatchJson, tombstoneWatch, stamp, HEADLINE,
  progress, today,
} from './model.js?v=11';

const DB = 'rivedi-preview';
const KV = 'kv';

function idb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(KV);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
let dbp = null;
const db = () => (dbp ||= idb());

export async function kvGet(key) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const r = d.transaction(KV).objectStore(KV).get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function kvSet(key, value) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(KV, 'readwrite');
    tx.objectStore(KV).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
export async function kvDelete(key) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(KV, 'readwrite');
    tx.objectStore(KV).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** A memo recorded here waits in this browser until the next sync puts it in Drive (the phone downloads it on play). */
export async function keepMemo(file, blob) {
  await kvSet(`memo:${file}`, blob);
  const list = (await kvGet('pendingMemos')) || [];
  if (!list.includes(file)) await kvSet('pendingMemos', [...list, file]);
}
export const memoBlob = (file) => kvGet(`memo:${file}`);
export async function memoUploaded(file) {
  const list = (await kvGet('pendingMemos')) || [];
  await kvSet('pendingMemos', list.filter((f) => f !== file));
}
/** Memo files any live watch refers to. */
export const referencedMemos = () => {
  const out = new Set();
  for (const { w } of watches.values()) if (!w.deleted) for (const m of w.memos) out.add(m.file);
  return out;
};

export async function kvClear() {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(KV, 'readwrite');
    tx.objectStore(KV).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- state ----------

/** id → { raw, t } and id → { raw, w } */
let titles = new Map();
let watches = new Map();
const listeners = new Set();
let saveTimer = null;
let version = 0;

export const onChange = (f) => listeners.add(f);
export const getVersion = () => version;

function changed({ local = true } = {}) {
  version++;
  cache = null;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 300);
  for (const f of listeners) f({ local });
}

async function persist() {
  const t = {};
  const w = {};
  for (const [id, v] of titles) t[id] = v.raw;
  for (const [id, v] of watches) w[id] = v.raw;
  await kvSet('journal', { titles: t, watches: w });
}

export async function flush() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    await persist();
  }
}

function putTitleRaw(raw) {
  titles.set(raw.id, { raw, t: readTitle(raw) });
}
function putWatchRaw(raw) {
  watches.set(raw.id, { raw, w: readWatch(raw) });
}

export async function load() {
  const j = (await kvGet('journal')) || (await import('./fixtures.js')).default;
  titles = new Map();
  watches = new Map();
  if (j) {
    for (const raw of Object.values(j.titles || {})) try { putTitleRaw(raw); } catch { /* skip a bad record */ }
    for (const raw of Object.values(j.watches || {})) try { putWatchRaw(raw); } catch { /* skip a bad record */ }
  }
  version++;
  cache = null;
}

export async function reset() {
  titles = new Map();
  watches = new Map();
  clearTimeout(saveTimer);
  saveTimer = null;
  await kvClear();
  changed({ local: false });
}

// ---------- reads ----------

let cache = null;
function views() {
  if (cache) return cache;
  const diary = [];
  const shelf = [];
  for (const { w } of watches.values()) {
    if (w.deleted) continue;
    const t = titles.get(w.titleId)?.t;
    if (!t || t.deleted) continue;
    if (w.watching) {
      if (w.stoppedAt == null) shelf.push(w);
    } else {
      diary.push(w);
    }
  }
  diary.sort((a, b) => b.day - a.day || b.createdAt - a.createdAt);
  shelf.sort((a, b) => b.updatedAt - a.updatedAt);
  const watchlist = [];
  for (const { t } of titles.values()) if (!t.deleted && t.watchlistAt != null) watchlist.push(t);
  cache = { diary, shelf, watchlist };
  return cache;
}

export const title = (id) => {
  const t = titles.get(id)?.t;
  return t && !t.deleted ? t : null;
};
export const titleAny = (id) => titles.get(id)?.t || null;
export const watch = (id) => {
  const w = watches.get(id)?.w;
  return w && !w.deleted ? w : null;
};
/** Finished watches, newest first (the Diary). */
export const diary = () => views().diary;
/** Shows in progress, most recently moved on first (Watchlist → Shows → Watching). */
export const shelf = () => views().shelf;
export const watchlist = () => views().watchlist;
/** Every live watch of a title, newest first, including one still in progress. */
export const watchesOf = (titleId) => {
  const out = [];
  for (const { w } of watches.values()) if (!w.deleted && w.titleId === titleId) out.push(w);
  return out.sort((a, b) => b.day - a.day || b.createdAt - a.createdAt);
};
export const headline = (w) => w.scores[HEADLINE];
/** Every title in the journal (not deleted). */
export const titleList = () => [...titles.values()].map((v) => v.t).filter((t) => !t.deleted);
export const isEmpty = () => titles.size === 0 && watches.size === 0;
export const counts = () => ({ titles: titles.size, watches: watches.size });

/** For sync: every item with its updatedAt and the JSON to upload. */
export function items() {
  const out = [];
  for (const [id, v] of titles) out.push({ name: `title-${id}.json`, u: v.t.updatedAt, raw: v.raw });
  for (const [id, v] of watches) out.push({ name: `watch-${id}.json`, u: v.w.updatedAt, raw: v.raw });
  return out;
}
export const localUpdatedAt = (name) => {
  if (name.startsWith('title-')) return titles.get(name.slice(6, -5))?.t.updatedAt;
  if (name.startsWith('watch-')) return watches.get(name.slice(6, -5))?.w.updatedAt;
  return undefined;
};

// ---------- writes (Store.kt) ----------

const now = () => Date.now();
/** An edit's time: now, but always after the copy it replaces, so a phone whose clock runs ahead can't outvote it. */
const after = (...prev) => Math.max(Date.now(), ...prev.filter((v) => Number.isFinite(v)).map((v) => v + 1));

/** Adds a title fetched from Wikipedia/TVmaze (or brings back a deleted one with fresh details). */
export function addTitle(details, { watchlist: onList = false } = {}) {
  const old = titles.get(details.id)?.t;
  if (old && !old.deleted) {
    if (onList && old.watchlistAt == null) setWatchlist(old.id, true);
    return old.id;
  }
  const t = after(old?.updatedAt);
  putTitleRaw(newTitleJson({ ...details, watchlistAt: onList ? t : null, pinnedAt: null, updatedAt: t }));
  changed();
  return details.id;
}

export function setWatchlist(id, on) {
  const v = titles.get(id);
  if (!v || (v.t.watchlistAt != null) === on) return;
  const t = after(v.t.updatedAt);
  putTitleRaw(patchTitle(v.raw, { watchlistAt: on ? t : null, pinnedAt: null, updatedAt: t }));
  changed();
}

export function setPinned(id, on) {
  const v = titles.get(id);
  if (!v || v.t.watchlistAt == null || (v.t.pinnedAt != null) === on) return;
  const t = after(v.t.updatedAt);
  putTitleRaw(patchTitle(v.raw, { pinnedAt: on ? t : null, updatedAt: t }));
  changed();
}

/**
 * Saves a log (new or edited), as Store.saveWatch: stamps when each score was set, keeps how long it waited on the
 * watchlist, and takes the title off the watchlist. [lines], if given, are this watch's lines (blank ones are dropped).
 */
export function saveWatch(edit, lines) {
  const before = edit.id ? watches.get(edit.id) : null;
  const title = titles.get(edit.titleId);
  if (!title) throw new Error('No such title');
  const t = after(before?.w.updatedAt, title.t.updatedAt);
  const listedAt = (before ? before.w.listedAt : null) ?? title.t.watchlistAt ?? null;
  const w = {
    ...edit,
    id: edit.id || crypto.randomUUID(),
    scoredAt: stamp(before && !before.w.deleted ? before.w : null, edit.scores, t),
    listedAt,
    updatedAt: t,
  };
  if (before) {
    putWatchRaw(patchWatch(before.raw, w));
  } else {
    putWatchRaw(newWatchJson({ ...w, createdAt: t }));
  }

  // Lines: this watch's are replaced in place, new ones go at the end, blank ones go. No lines given (the log
  // stopped asking for them in 0.93.18): they stay exactly as they are.
  const kept = [];
  const mine = new Map((lines || []).filter((l) => l.text.trim()).map((l) => [l.id, l]));
  let linesChanged = false;
  if (lines) for (const l of title.t.lines) {
    if (l.watchId === w.id) {
      const e = mine.get(l.id);
      if (e) {
        const next = { ...l, text: e.text.trim(), who: e.who.trim() };
        if (next.text !== l.text || next.who !== l.who) linesChanged = true;
        kept.push(next);
        mine.delete(l.id);
      } else {
        linesChanged = true;
      }
    } else {
      kept.push(l);
    }
  }
  for (const e of mine.values()) {
    kept.push({ id: e.id, text: e.text.trim(), who: e.who.trim(), note: '', createdAt: t, watchId: w.id });
    linesChanged = true;
  }

  const changes = {};
  if (linesChanged) changes.lines = kept;
  if (title.t.watchlistAt != null) {
    changes.watchlistAt = null;
    changes.pinnedAt = null;
  }
  if (Object.keys(changes).length) putTitleRaw(patchTitle(title.raw, { ...changes, updatedAt: t }));
  changed();
  return w.id;
}

/** Puts a title back on the watchlist exactly as it was (Undo after Remove: same date added, same pin). */
export function restoreWatchlist(id, watchlistAt, pinnedAt) {
  const v = titles.get(id);
  if (!v) return;
  putTitleRaw(patchTitle(v.raw, { watchlistAt, pinnedAt, updatedAt: after(v.t.updatedAt) }));
  changed();
}

/** A few fields of a watch (progress, stopping a show), as the phone's Store.saveWatch(w.copy(…)) would. */
export function editWatch(id, changes) {
  const v = watches.get(id);
  if (!v || v.w.deleted) return;
  putWatchRaw(patchWatchRaw(v.raw, { ...changes, updatedAt: after(v.w.updatedAt) }));
  changed();
}

const episodesIn = (t, season) => (t.seasonEpisodes[season - 1] > 0 ? t.seasonEpisodes[season - 1] : null);
const moreAfter = (t, season) => (t.seasons != null ? season < t.seasons : false) || episodesIn(t, season + 1) != null;

/**
 * +1 episode (Shows.plusOne): counts up; past a season's known last episode it rolls into the next season, and at the
 * show's last episode it stays there. Returns where you are now and what to restore for Undo.
 */
export function plusOne(id) {
  const v = watches.get(id);
  const t = v && titles.get(v.w.titleId)?.t;
  if (!t) return null;
  const w = v.w;
  const p = progress(w);
  const n = episodesIn(t, p.season);
  const next = (p.episode ?? 0) + 1;
  let np;
  if (n == null || next <= n) np = { season: p.season, episode: next };
  else np = moreAfter(t, p.season) ? { season: p.season + 1, episode: 1 } : { season: p.season, episode: n };
  let s = Math.max(1, np.season);
  const last = t.ongoing ? null : t.seasons;
  if (last != null) s = Math.min(s, last);
  const undo = { progressSeason: w.progressSeason, progressEpisode: w.progressEpisode, seasons: w.seasons, whole: w.whole };
  editWatch(id, { progressSeason: s, progressEpisode: np.episode, seasons: [s], whole: false });
  return { season: s, episode: np.episode, undo };
}

/**
 * Start watching a show (Shows.start): one already on the shelf stays; a stopped one comes back; otherwise a new watch
 * starts at the season after the last one you finished, episode 1. Starting takes the show off the watchlist.
 */
export function startWatching(titleId) {
  const v = titles.get(titleId);
  if (!v) return null;
  const t = v.t;
  const ws = watchesOf(titleId);
  const on = ws.find((w) => w.watching && w.stoppedAt == null);
  if (on) return on.id;
  const stopped = ws.filter((w) => w.watching && w.stoppedAt != null).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (stopped) {
    editWatch(stopped.id, { stoppedAt: null });
    if (t.watchlistAt != null) setWatchlist(titleId, false);
    return stopped.id;
  }
  const last = ws.filter((w) => !w.watching).reduce((m, w) => Math.max(m, w.whole ? (t.seasons || 1) : Math.max(0, ...w.seasons)), 0);
  const s = t.seasons ? Math.min(last + 1, t.seasons) : last + 1;
  const now = after(t.updatedAt);
  const id = crypto.randomUUID();
  const raw = newWatchJson({ id, titleId, day: today(), precision: 'DAY', seasons: [s], whole: false, scores: {}, createdAt: now, updatedAt: now, listedAt: t.watchlistAt ?? null });
  raw.watching = true;
  raw.progressSeason = s;
  raw.progressEpisode = 1;
  putWatchRaw(raw);
  if (t.watchlistAt != null) putTitleRaw(patchTitle(v.raw, { watchlistAt: null, pinnedAt: null, updatedAt: now }));
  changed();
  return id;
}

export function deleteWatch(id) {
  const v = watches.get(id);
  if (!v || v.w.deleted) return;
  putWatchRaw(tombstoneWatch(v.raw, after(v.w.updatedAt)));
  changed();
}

/**
 * Items pulled from Drive: last write wins per item; memos are unioned, as on the phone (their audio may only be on
 * the phone that recorded it), unless the incoming copy is a delete.
 */
export function merge(remoteTitles, remoteWatches) {
  let n = 0;
  for (const raw of remoteTitles) {
    let r;
    try { r = readTitle(raw); } catch { continue; }
    const l = titles.get(r.id);
    if (!l || r.updatedAt > l.t.updatedAt) {
      let next = raw;
      // Poster colours are worked out on each phone: keep ours if the incoming copy has none for the same poster.
      if (l && r.glow.length === 0 && l.t.poster === r.poster && Array.isArray(l.raw.glow) && l.raw.glow.length) {
        next = { ...raw, glow: l.raw.glow, glowOf: l.raw.glowOf };
      }
      putTitleRaw(next);
      n++;
    }
  }
  for (const raw of remoteWatches) {
    let r;
    try { r = readWatch(raw); } catch { continue; }
    const l = watches.get(r.id);
    if (!l || r.updatedAt > l.w.updatedAt) {
      let next = raw;
      if (l && !r.deleted) {
        const seen = new Set();
        const memos = [...(Array.isArray(raw.memos) ? raw.memos : []), ...(Array.isArray(l.raw.memos) ? l.raw.memos : [])]
          .filter((m) => m && typeof m.file === 'string' && !seen.has(m.file) && seen.add(m.file));
        next = { ...raw, memos };
      }
      putWatchRaw(next);
      n++;
    }
  }
  if (n > 0) changed({ local: false });
  return n;
}
