// Rivedi's record format, read and written exactly as the Android app does (Model.kt, format v2).
//
// The store keeps every item's raw JSON as it came from Drive. Edits change only the fields they touch and leave
// everything else in place, so nothing the phone wrote (glow, people, context, memos' waves…) is ever lost.

export const FORMAT = 2;
export const SCALE_VERSION = 1;
export const DETAILS_V = 7;
/** The headline score: the first in the app's Settings → Scores, Overall unless reordered on the phone. */
export const HEADLINE = 'overall';
export const BACKFILL_DAYS = 14;

export const AXES = {
  overall: 'Overall', engagement: 'Engaging', memorable: 'Memorable', direction: 'Direction',
  screenplay: 'Screenplay', performances: 'Performances', score: 'Music & score', visuals: 'Visuals',
  dialogue: 'Dialogue', meaning: 'Meaning', impact: 'Emotional impact', rewatch: 'Rewatchability',
};
const LEGACY_AXES = {
  STORY: 'screenplay', DIRECTION: 'direction', PERFORMANCES: 'performances',
  SOUND: 'score', VISUALS: 'visuals', ENGAGEMENT: 'engagement',
};
export const axisLabel = (id) => AXES[id] || 'Score';

// ---------- small JSON helpers, matching org.json's opt* on the phone ----------

const has = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== null;
const str = (o, k) => (has(o, k) ? String(o[k]) : '');
const num = (o, k, d = 0) => {
  if (!has(o, k)) return d;
  const v = Number(o[k]);
  return Number.isFinite(v) ? v : d;
};
const intOrNull = (o, k) => {
  if (!has(o, k)) return null;
  const v = Number(o[k]);
  return Number.isFinite(v) ? Math.trunc(v) : null;
};
const bool = (o, k) => o != null && o[k] === true;
const strings = (a) => (Array.isArray(a) ? a.map(String) : []);

// ---------- scores ----------

export const clamp = (t) => Math.max(0, Math.min(100, t));
/** THE score formatter: one decimal, "7.0", except a perfect score, which reads "10" (the owner's choice). */
export const scoreText = (t) => (t >= 100 ? '10' : `${Math.floor(t / 10)}.${t % 10}`);

function readScores(o) {
  const s10 = o.scores10;
  if (s10 && typeof s10 === 'object' && !Array.isArray(s10)) {
    const out = {};
    for (const k of Object.keys(s10)) {
      const v = Number(s10[k]);
      if (Number.isFinite(v)) out[k] = clamp(Math.trunc(v));
    }
    return out;
  }
  const s = o.scores;
  if (s && typeof s === 'object' && !Array.isArray(s)) {
    const out = {};
    for (const k of Object.keys(s)) {
      const v = Number(s[k]);
      if (Number.isFinite(v) && v >= 1.0) out[LEGACY_AXES[k] || k] = clamp(Math.round(v * 10));
    }
    return out;
  }
  return {};
}

// ---------- days (LocalDate.toEpochDay) ----------

export const epochDay = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400000);
export const today = () => {
  const n = new Date();
  return epochDay(n.getFullYear(), n.getMonth() + 1, n.getDate());
};
/** {y, m, d} of an epoch day. */
export const ymd = (day) => {
  const t = new Date(day * 86400000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
export const dayToIso = (day) => {
  const { y, m, d } = ymd(day);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};
export const isoToDay = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return epochDay(y, m, d);
};
const dayOfMillis = (ms) => {
  const t = new Date(ms);
  return epochDay(t.getFullYear(), t.getMonth() + 1, t.getDate());
};

/** From memory: only the year (or nothing) is known, or it was logged more than 14 days after the day. */
export function looksBackfilled(day, precision, loggedAt) {
  if (precision !== 'DAY') return true;
  if (loggedAt <= 0) return false;
  return dayOfMillis(loggedAt) - day > BACKFILL_DAYS;
}

// ---------- reading ----------

export function readTitle(o) {
  if (!o || typeof o.id !== 'string') throw new Error('title without id');
  const kind = o.kind === 'TV' ? 'TV' : 'MOVIE';
  return {
    id: o.id,
    kind,
    name: str(o, 'name'),
    year: intOrNull(o, 'year'),
    qid: str(o, 'qid'),
    wiki: str(o, 'wiki'),
    poster: str(o, 'poster'),
    credit: str(o, 'credit'),
    runtime: intOrNull(o, 'runtime'),
    seasons: intOrNull(o, 'seasons'),
    seasonEpisodes: Array.isArray(o.seasonEpisodes) ? o.seasonEpisodes.map((v) => Math.max(0, Math.trunc(Number(v) || 0))) : [],
    genres: strings(o.genres),
    watchlistAt: intOrNull(o, 'watchlistAt'),
    pinnedAt: intOrNull(o, 'pinnedAt'),
    endYear: intOrNull(o, 'endYear'),
    ongoing: bool(o, 'ongoing'),
    scores: Array.isArray(o.scores) ? o.scores.filter((s) => s && typeof s === 'object').map((s) => ({ source: str(s, 'source'), value: str(s, 'value') })) : [],
    trailer: str(o, 'trailer'),
    imdb: str(o, 'imdb'),
    released: str(o, 'released'),
    lines: Array.isArray(o.lines) ? o.lines.filter((l) => l && typeof l === 'object').map(readLine).filter((l) => l.text.trim() !== '') : [],
    glow: Array.isArray(o.glow) ? o.glow.map((v) => Number(v) | 0) : [],
    updatedAt: num(o, 'updatedAt'),
    deleted: bool(o, 'deleted'),
  };
}

function readLine(o) {
  return {
    id: str(o, 'id') || crypto.randomUUID(),
    text: str(o, 'text'),
    who: str(o, 'who'),
    note: str(o, 'note'),
    createdAt: num(o, 'createdAt'),
    watchId: str(o, 'watchId'),
  };
}

function readMemo(o) {
  return {
    file: String(o.file),
    durationMs: num(o, 'durationMs'),
    createdAt: num(o, 'createdAt'),
    transcript: str(o, 'transcript'),
  };
}

export function readWatch(o) {
  if (!o || typeof o.id !== 'string' || typeof o.titleId !== 'string') throw new Error('watch without id');
  const precision = ['DAY', 'YEAR', 'UNKNOWN'].includes(o.precision) ? o.precision : 'DAY';
  const day = has(o, 'day') ? Math.trunc(Number(o.day)) : today();
  const createdAt = num(o, 'createdAt');
  return {
    id: o.id,
    titleId: o.titleId,
    day,
    precision,
    seasons: Array.isArray(o.seasons) ? o.seasons.map((v) => Math.trunc(Number(v))).filter(Number.isFinite).sort((a, b) => a - b) : [],
    whole: bool(o, 'whole'),
    episodes: str(o, 'episodes') || str(o, 'season'),
    watching: bool(o, 'watching'),
    progressSeason: intOrNull(o, 'progressSeason'),
    progressEpisode: intOrNull(o, 'progressEpisode'),
    stoppedAt: intOrNull(o, 'stoppedAt'),
    scores: readScores(o),
    scoredAt: o.scoredAt && typeof o.scoredAt === 'object' ? Object.fromEntries(Object.entries(o.scoredAt).map(([k, v]) => [k, Number(v)])) : {},
    mood: str(o, 'mood'),
    thoughts: str(o, 'thoughts'),
    why: str(o, 'why'),
    line: str(o, 'line'),
    memos: Array.isArray(o.memos) ? o.memos.filter((m) => m && typeof m.file === 'string').map(readMemo) : [],
    backfill: Object.prototype.hasOwnProperty.call(o, 'isBackfill') ? o.isBackfill === true : looksBackfilled(day, precision, createdAt),
    listedAt: Object.prototype.hasOwnProperty.call(o, 'listedAt') ? num(o, 'listedAt') : null,
    createdAt,
    updatedAt: num(o, 'updatedAt'),
    deleted: bool(o, 'deleted'),
  };
}

// ---------- writing ----------
//
// Field for field what Title.toJson / Watch.toJson write. putOpt(key, null) on the phone leaves the key out, so a
// null here deletes the key rather than writing null (Watch.listedAt in particular reads a JSON null as 0).

function setOpt(o, k, v) {
  if (v === null || v === undefined) delete o[k];
  else o[k] = v;
}

/** A brand-new title, as Title.toJson writes it. */
export function newTitleJson(t) {
  const o = {
    id: t.id, kind: t.kind, name: t.name,
  };
  setOpt(o, 'year', t.year ?? null);
  Object.assign(o, { qid: t.qid || '', wiki: t.wiki || '', poster: t.poster || '', credit: t.credit || '' });
  setOpt(o, 'runtime', t.runtime ?? null);
  setOpt(o, 'seasons', t.seasons ?? null);
  o.genres = t.genres || [];
  o.overview = t.overview || '';
  if (t.seasonEpisodes && t.seasonEpisodes.length) o.seasonEpisodes = t.seasonEpisodes;
  setOpt(o, 'watchlistAt', t.watchlistAt ?? null);
  setOpt(o, 'pinnedAt', t.pinnedAt ?? null);
  setOpt(o, 'endYear', t.endYear ?? null);
  o.ongoing = !!t.ongoing;
  o.note = '';
  o.scores = (t.scores || []).map((s) => ({ source: s.source, value: s.value }));
  Object.assign(o, {
    trailer: t.trailer || '', imdb: t.imdb || '', released: t.released || '',
    detailsAt: t.detailsAt || 0, detailsV: t.detailsV || 0,
    countries: t.countries || [], languages: t.languages || [], people: t.people || [],
    lines: [],
    v: FORMAT, updatedAt: t.updatedAt, deleted: false,
  });
  return o;
}

const lineJson = (l) => {
  const o = { id: l.id, text: l.text, who: l.who || '', note: l.note || '', createdAt: l.createdAt };
  if (l.watchId) o.watchId = l.watchId;
  return o;
};

/** A copy of a title's raw JSON with [changes] applied (watchlistAt, pinnedAt, lines, updatedAt, deleted…). */
export function patchTitle(raw, changes) {
  const o = structuredClone(raw);
  for (const [k, v] of Object.entries(changes)) {
    if (k === 'lines') o.lines = v.map(lineJson);
    else setOpt(o, k, v);
  }
  o.v = FORMAT;
  return o;
}

function scoresJson(scores) {
  const s10 = {};
  const dec = {};
  for (const [k, v] of Object.entries(scores)) {
    s10[k] = v;
    dec[k] = v / 10; // decimals too, as the phone still writes them for old readers
  }
  return { scores10: s10, scores: dec };
}

/** A brand-new watch, as Watch.toJson writes it. */
export function newWatchJson(w) {
  const o = {
    id: w.id, titleId: w.titleId, day: w.day, precision: w.precision,
    seasons: w.seasons || [], whole: !!w.whole, episodes: w.episodes || '', watching: false,
  };
  Object.assign(o, scoresJson(w.scores || {}));
  o.scoredAt = { ...(w.scoredAt || {}) };
  Object.assign(o, { isBackfill: !!w.backfill, scaleVersion: SCALE_VERSION, v: FORMAT });
  setOpt(o, 'listedAt', w.listedAt ?? null);
  Object.assign(o, {
    context: {}, wanted: '', energy: '', effort: '', bestWith: '',
    mood: w.mood || '', thoughts: w.thoughts || '', why: w.why || '', line: w.line || '',
    memos: [], createdAt: w.createdAt, updatedAt: w.updatedAt, deleted: false,
  });
  return o;
}

/** A copy of a watch's raw JSON with the fields the web log edits replaced. */
export function patchWatch(raw, w) {
  const o = structuredClone(raw);
  const set = {
    day: w.day, precision: w.precision, seasons: w.seasons, whole: w.whole,
    mood: w.mood, thoughts: w.thoughts, why: w.why, line: w.line,
    isBackfill: w.backfill, scoredAt: w.scoredAt, updatedAt: w.updatedAt, watching: w.watching,
  };
  for (const [k, v] of Object.entries(set)) if (v !== undefined) o[k] = v;
  if (w.scores) Object.assign(o, scoresJson(w.scores));
  if (w.listedAt !== undefined) setOpt(o, 'listedAt', w.listedAt);
  o.v = FORMAT;
  return o;
}

/** A copy of a watch's raw JSON with [changes] set as given (null removes a key, as putOpt does on the phone). */
export function patchWatchRaw(raw, changes) {
  const o = structuredClone(raw);
  for (const [k, v] of Object.entries(changes)) setOpt(o, k, v);
  o.v = FORMAT;
  return o;
}

/** A deleted watch: a tombstone, so the delete reaches the phone. Its memos go with it, as on the phone. */
export function tombstoneWatch(raw, now) {
  const o = structuredClone(raw);
  o.deleted = true;
  o.memos = [];
  o.updatedAt = now;
  o.v = FORMAT;
  return o;
}

/**
 * When each score was given: new or changed since the saved copy → now; left alone → keeps its time (dropped if it
 * had none); cleared → gone. Store.stamp on the phone.
 */
export function stamp(before, scores, now) {
  const out = {};
  for (const k of Object.keys(scores)) {
    const t = before && before.scores[k] === scores[k] ? before.scoredAt[k] : now;
    if (t !== undefined && t !== null) out[k] = t;
  }
  return out;
}

// ---------- display helpers ----------

/** "2022 – Present", "2008 – 2013", or the one year (Fmt.years, no-break spaces around an en dash). */
export function years(t) {
  if (t.year == null) return '';
  const R = ' – ';
  if (t.kind !== 'TV') return String(t.year);
  if (t.ongoing) return `${t.year}${R}Present`;
  if (t.endYear != null && t.endYear > t.year) return `${t.year}${R}${t.endYear}`;
  return String(t.year);
}

/** Which part of a show a watch covers: nothing for the whole show, else "S3", "S3–4", "S1, S3" (Shows.part). */
export function part(w, t) {
  const s = w.seasons;
  if (w.whole || s.length === 0) return '';
  const total = t ? t.seasons : null;
  if (total != null && total > 0 && Array.from({ length: total }, (_, i) => i + 1).every((n) => s.includes(n))) return '';
  if (s.length === 1) return `S${s[0]}`;
  if (s.every((v, i) => i === 0 || v === s[i - 1] + 1)) return `S${s[0]}–${s[s.length - 1]}`;
  return s.map((v) => `S${v}`).join(', ');
}

/** Where a show in progress is: saved progress, else its last season and the episode its note names. */
export function progress(w) {
  const m = /\b(?:ep(?:isode)?s?\.?|e)\s*(\d+)(?:\s*[–\-—to]+\s*(\d+))?/i.exec(w.episodes || '');
  const noted = m ? Number(m[2] || m[1]) : null;
  return { season: w.progressSeason ?? w.seasons[w.seasons.length - 1] ?? 1, episode: w.progressEpisode ?? noted };
}

/** An ARGB int (Title.glow) as a CSS colour. */
export const argb = (v, alpha = 1) => `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${alpha})`;
