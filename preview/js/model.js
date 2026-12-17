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
    cast: strings(o.cast),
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
    wave: Array.isArray(o.wave) ? o.wave.map((v) => Math.max(0, Math.min(100, Number(v) | 0))) : [],
  };
}

/** Memo.toJson; a memo already in the file keeps its JSON exactly as the phone wrote it. */
function memosJson(memos, before) {
  const had = new Map((Array.isArray(before) ? before : []).filter((m) => m && typeof m.file === 'string').map((m) => [m.file, m]));
  return memos.map((m) => had.get(m.file) || {
    file: m.file, durationMs: m.durationMs, createdAt: m.createdAt,
    ...(m.wave && m.wave.length ? { wave: m.wave } : {}),
    ...(m.transcript && m.transcript.trim() ? { transcript: m.transcript.trim() } : {}),
  });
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
    energy: optKey(str(o, 'energy')),
    wanted: str(o, 'wanted'),
    context: o.context && typeof o.context === 'object' && !Array.isArray(o.context)
      ? Object.fromEntries(Object.entries(o.context).filter(([, v]) => v != null).map(([k, v]) => [k, optKey(String(v))])) : {},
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
  Object.assign(o, { qid: t.qid || '', wiki: t.wiki || '', poster: t.poster || '', credit: t.credit || '', cast: t.cast || [] });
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
    context: { ...(w.context || {}) }, wanted: '', energy: w.energy || '', effort: '', bestWith: '',
    mood: w.mood || '', thoughts: w.thoughts || '', why: w.why || '', line: w.line || '',
    memos: memosJson(w.memos || [], []), createdAt: w.createdAt, updatedAt: w.updatedAt, deleted: false,
  });
  return o;
}

/** A copy of a watch's raw JSON with the fields the web log edits replaced. */
export function patchWatch(raw, w) {
  const o = structuredClone(raw);
  const set = {
    day: w.day, precision: w.precision, seasons: w.seasons, whole: w.whole,
    mood: w.mood, thoughts: w.thoughts, why: w.why, line: w.line, energy: w.energy,
    isBackfill: w.backfill, scoredAt: w.scoredAt, updatedAt: w.updatedAt, watching: w.watching,
  };
  for (const [k, v] of Object.entries(set)) if (v !== undefined) o[k] = v;
  if (w.scores) Object.assign(o, scoresJson(w.scores));
  // How you watched: only the keys the log sets; an older watch's detailed setup stays as it is.
  if (w.memos) o.memos = memosJson(w.memos, raw.memos);
  if (w.context) o.context = { ...(o.context && typeof o.context === 'object' ? o.context : {}), ...w.context };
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

// ---------- how you watched (Model.kt: Opts, HowWatched, 0.93.16–17) ----------

const OPT_LABELS = {
  '4k_oled_tv': '4K OLED TV', laptop: 'Laptop', phone: 'Phone', projector: 'Projector', cinema: 'Cinema', imax: 'IMAX',
  tv_speakers: 'TV speakers', speaker: 'Speaker', soundbar: 'Soundbar', surround: 'Surround', headphones: 'Headphones',
  earbuds: 'Earbuds', laptop_speakers: 'Laptop speakers', dark: 'Dark', dim_warm: 'Dim, warm', lights_on: 'Lights on',
  alone: 'Alone', partner: 'Partner', friends: 'Friends', family: 'Family', crowd: 'A crowd',
  uninterrupted: 'Uninterrupted', few_interruptions: 'A few interruptions', people_around: 'People coming and going',
  half_watching: 'Half-watching', my_room: 'My room', friends_room: 'Friend’s room', living_room: 'Living room',
  travelling: 'Travelling', something_easy: 'Something easy', to_think: 'To think', blown_away: 'To be blown away',
  with_people: 'To watch with people', comfort_rewatch: 'A comfort rewatch', fresh: 'Fresh', tired: 'Tired',
  distracted: 'Distracted', easy_watch: 'Easy watch', needs_attention: 'Needs attention', demanding: 'Demanding, worth it',
  one_person: 'One person', a_group: 'A group', a_cinema: 'A cinema',
};
const OPT_KEYS = Object.fromEntries(Object.entries(OPT_LABELS).map(([k, v]) => [v.toLowerCase(), k]));
/** Opts.key: a stored label from an old file reads as its key; a key stays a key. */
function optKey(v) {
  if (!v || OPT_LABELS[v]) return v;
  return OPT_KEYS[v.toLowerCase()] || v;
}
export const optLabel = (k) => OPT_LABELS[k] || k;

export const ENERGY = ['fresh', 'tired', 'distracted'];
// How you watched (HowWatched, 0.93.19): Setup, Attention and With, one optional choice each. Keys are frozen.
export const SETUPS = [['cinema', 'Cinema'], ['home_theatre', 'Home theatre'], ['tv_laptop', 'TV / laptop'], ['phone', 'Phone']];
export const ATTENTION = [['locked_in', 'Locked in'], ['mostly', 'Mostly'], ['half', 'Half-watching']];
export const COMPANY = [['alone', 'Alone', 'Alone'], ['someone', 'Someone', 'With someone'], ['group', 'Group', 'With a group']];
export const SETUP = 'setup';
export const FOCUS = 'focus';
export const WITH = 'with';
/** 0.93.16–0.93.18's Where (cinema / home / on_the_go): read, never written again. */
export const WHERE = 'where';
/** Stored when a choice is cleared on an older watch, so its old detail doesn't show through again. */
export const NONE = 'none';

/** Setup: the choice if made, else read from older data (HowWatched.place). */
export function placeOf(w) {
  const c = w.context || {};
  if (c[SETUP] != null) return SETUPS.some(([k]) => k === c[SETUP]) ? c[SETUP] : null;
  if (c[WHERE] != null) return { cinema: 'cinema', home: 'tv_laptop', on_the_go: 'phone' }[c[WHERE]] || null;
  if (c.screen === 'cinema' || c.screen === 'imax' || c.place === 'cinema') return 'cinema';
  if (c.screen === 'phone' || c.place === 'travelling') return 'phone';
  if (c.screen === 'projector') return 'home_theatre';
  if (c.screen != null || ['my_room', 'friends_room', 'living_room'].includes(c.place)) return 'tv_laptop';
  return null;
}
/** Attention: the choice if made, else the old dimension (HowWatched.attention). */
export function attentionOf(w) {
  const c = w.context || {};
  if (c[FOCUS] != null) return ATTENTION.some(([k]) => k === c[FOCUS]) ? c[FOCUS] : null;
  if (c.attention === 'uninterrupted') return 'locked_in';
  if (c.attention === 'few_interruptions' || c.attention === 'people_around') return 'mostly';
  if (c.attention === 'half_watching') return 'half';
  return null;
}
/** With: the new choice if made, else the old company (HowWatched.company). */
export function companyOf(w) {
  const c = w.context || {};
  if (c[WITH] != null) return COMPANY.some(([k]) => k === c[WITH]) ? c[WITH] : null;
  if (c.company === 'alone') return 'alone';
  if (c.company === 'partner') return 'someone';
  if (['friends', 'family', 'crowd'].includes(c.company)) return 'group';
  return null;
}
/** The setup picked most recently on a log, the default for the next new one (HowWatched.lastSetup). */
export function lastSetup(watches) {
  const w = watches.filter((x) => x.context && x.context[SETUP] != null && x.context[SETUP] !== NONE)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  return w ? placeOf(w) : null;
}
/** "Cinema · Locked in · With someone", or '' (HowWatched.line). */
export function howLine(w) {
  const p = SETUPS.find(([k]) => k === placeOf(w));
  const a = ATTENTION.find(([k]) => k === attentionOf(w));
  const c = COMPANY.find(([k]) => k === companyOf(w));
  return [p?.[1], a?.[1], c?.[2]].filter(Boolean).join(' · ');
}
/** An entry's own notes: energy going in, state of mind, a typed "wanted" (TitleScreen.oldNotes). */
const WANTED = ['something_easy', 'to_think', 'blown_away', 'with_people', 'comfort_rewatch'];
export function notesOf(w) {
  return [
    w.energy ? `Going in ${optLabel(w.energy).toLowerCase()}` : '',
    (w.mood || '').trim(),
    w.wanted && w.wanted.trim() && !WANTED.includes(optKey(w.wanted.trim())) ? `Wanted ${w.wanted.trim()}` : '',
  ].filter(Boolean).join(' · ');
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
