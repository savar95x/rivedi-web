// Film and show data from Wikipedia + Wikidata (no key, open data) and TVmaze for shows: the same sources and the
// same rules as the phone (Wiki.kt, Maze.kt, Extras.kt), so a title added here is the title the phone would add.

import { DETAILS_V } from './model.js?v=11';

const WP = 'https://en.wikipedia.org/w/api.php';
const WD = 'https://www.wikidata.org/w/api.php';
const MAZE = 'https://api.tvmaze.com';

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) {
    const e = new Error(`HTTP ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return r.json();
}
const wp = (params) => get(`${WP}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`);
const wd = (params) => get(`${WD}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`);

// ---------- TVmaze ----------

function parseShow(o) {
  if (!o || !(o.id > 0) || !o.name) return null;
  const img = o.image || {};
  const poster = ([img.original, img.medium].find((u) => typeof u === 'string' && u.startsWith('http')) || '').replace('http://', 'https://');
  const status = o.status && o.status !== 'null' ? o.status : '';
  const type = o.type || '';
  const network = (o.webChannel || o.network)?.name || '';
  const year = parseInt(String(o.premiered || '').slice(0, 4), 10) || null;
  const kindText = { '': 'series', scripted: 'series', documentary: 'documentary series', animation: 'animated series' }[type.toLowerCase()] ?? `${type.toLowerCase()} series`;
  return {
    id: o.id,
    name: o.name,
    year,
    poster,
    imdb: typeof o.externals?.imdb === 'string' && o.externals.imdb.startsWith('tt') ? o.externals.imdb : '',
    genres: Array.isArray(o.genres) ? o.genres.map(String) : [],
    endYear: parseInt(String(o.ended || '').slice(0, 4), 10) || null,
    ongoing: status === 'Running' || status === 'To Be Determined' || status === 'In Development',
    // Minutes in an average episode (0.93.3): TVmaze's averageRuntime, else its fixed runtime.
    runtime: [o.averageRuntime, o.runtime].map(Number).find((v) => Number.isInteger(v) && v > 0) ?? null,
    description: [year, kindText].filter(Boolean).join(' ') + (network ? ` · ${network}` : ''),
  };
}

const mazeSearch = async (q) => (await get(`${MAZE}/search/shows?q=${encodeURIComponent(q)}`)).map((x) => parseShow(x?.show)).filter(Boolean);
async function mazeByImdb(imdb) {
  if (!imdb) return null;
  try {
    return parseShow(await get(`${MAZE}/lookup/shows?imdb=${encodeURIComponent(imdb)}`));
  } catch {
    return null;
  }
}

// ---------- search ----------

const PAGE_PROPS = {
  prop: 'pageimages|pageprops|description', ppprop: 'wikibase_item',
  piprop: 'thumbnail', pithumbsize: '1000', pilicense: 'any', pilimit: '20',
};

const TV = /\b(television|tv|web|streaming|anime|animated)\b.*\b(series|show|serial|programme|program|miniseries|sitcom)\b|\bminiseries\b|\bweb series\b|\bsitcom\b|\bsoap opera\b|\btelevision film\b|\bdocu-?series\b|\bdocumentary (mini)?series\b/i;
const FILM = /\b(film|movie)\b/i;
const NOT_A_TITLE = /\b(score|soundtrack|album|song|single|director|actor|actress|producer|studio|company|festival|award|franchise|character|series of films|film series|novel|book|episode|season|video game|filmography|list of)\b/i;

export function kindOf(d) {
  if (!d || !d.trim()) return null;
  if (NOT_A_TITLE.test(d)) return null;
  if (/television film/i.test(d)) return 'MOVIE';
  if (TV.test(d)) return 'TV';
  if (FILM.test(d)) return 'MOVIE';
  return null;
}
const yearOf = (d) => {
  const m = /\b(18[89]\d|19\d\d|20\d\d)\b/.exec(d || '');
  return m ? Number(m[0]) : null;
};
export const cleanName = (t) => t.replace(/\s*\([^)]*\)\s*$/, '').trim();

const EN_THUMB = /^(https?:\/\/upload\.wikimedia\.org\/wikipedia\/en\/)thumb\/([0-9a-f]\/[0-9a-f]{2}\/)([^/]+)\/\d+px-\3$/;
/** A film's poster file itself rather than a scaled thumbnail of it (Wiki.original). */
export function original(url) {
  const m = EN_THUMB.exec(url || '');
  return m ? m[1] + m[2] + m[3] : (url || '');
}

export const squash = (s) => s.toLowerCase().replace(/&/g, ' and ').normalize('NFD').replace(/[^a-z0-9]/g, '');
const ARTICLE = /^\s*(the|a|an)\s+/i;
export function matchScore(name, q) {
  const n = [squash(name), squash(name.replace(ARTICLE, ''))];
  const w = [squash(q), squash(q.replace(ARTICLE, ''))].filter(Boolean);
  if (!w.length) return 0;
  if (n.some((a) => w.some((b) => a === b))) return 3;
  if (n.some((a) => w.some((b) => a.startsWith(b)))) return 2;
  if (n.some((a) => w.some((b) => a.includes(b)))) return 1;
  return 0;
}

function parseSearch(o, limited) {
  const pages = o?.query?.pages;
  if (!Array.isArray(pages)) return [];
  return [...pages].sort((a, b) => (a.index ?? 1e9) - (b.index ?? 1e9)).map((p) => {
    const desc = p.description || '';
    const kind = kindOf(desc) || (limited && !NOT_A_TITLE.test(desc) ? limited : null);
    if (!kind) return null;
    const qid = p.pageprops?.wikibase_item || '';
    if (!qid) return null;
    return { kind, qid, wiki: p.title, name: cleanName(p.title), year: yearOf(desc), poster: original(p.thumbnail?.source || ''), description: desc };
  }).filter(Boolean);
}

const fullText = async (search, kind) => parseSearch(await wp({
  action: 'query', formatversion: '2', redirects: '1', generator: 'search', gsrnamespace: '0', gsrlimit: '20', gsrsearch: search, ...PAGE_PROPS,
}), kind);
const completion = async (q) => parseSearch(await wp({
  action: 'query', formatversion: '2', redirects: '1', generator: 'prefixsearch', gpsnamespace: '0', gpslimit: '20', gpsprofile: 'fuzzy-subphrases', gpssearch: q, ...PAGE_PROPS,
}), null);

function respaced(q) {
  if (q.includes(' ') || q.length < 6 || !/^[\p{L}\p{N}]+$/u.test(q)) return null;
  const parts = [];
  for (let i = 3; i <= q.length - 3; i++) parts.push(`"${q.slice(0, i)} ${q.slice(i)}"`);
  return parts.join(' OR ');
}
function fuzzy(q) {
  const words = q.split(/\s+/).filter(Boolean);
  const ok = (w) => w.length >= 4 && /^[\p{L}\p{N}]+$/u.test(w);
  if (!words.some(ok)) return null;
  return words.map((w) => (ok(w) ? `${w}~` : w)).join(' ');
}

export const hitId = (h) => (h.qid ? `wd:${h.qid}` : `custom:tvmaze-${h.maze}`);

function merge(q, lists, shows) {
  const best = new Map();
  for (const list of lists) {
    list.forEach((h, i) => {
      const old = best.get(h.qid);
      if (!old || i < old[1]) best.set(h.qid, [old ? old[0] : h, i]);
    });
  }
  const used = new Set();
  const out = [...best.values()].map(([h, i]) => {
    if (h.kind === 'TV') {
      const s = shows.find((s) => !used.has(s.id) && squash(s.name) === squash(h.name) && (h.year == null || s.year == null || Math.abs(h.year - s.year) <= 1));
      if (s) {
        used.add(s.id);
        return [{ ...h, poster: s.poster || h.poster, maze: s.id, imdb: s.imdb, endYear: s.endYear, ongoing: s.ongoing, runtime: s.runtime }, i];
      }
    }
    return [h, i];
  });
  shows.filter((s) => !used.has(s.id)).slice(0, 6).forEach((s, i) => {
    out.push([{ kind: 'TV', qid: '', wiki: '', name: s.name, year: s.year, poster: s.poster, description: s.description, maze: s.id, imdb: s.imdb, genres: s.genres, endYear: s.endYear, ongoing: s.ongoing, runtime: s.runtime }, i + 2]);
  });
  return out.map((x, k) => [...x, k])
    .sort((a, b) => matchScore(b[0].name, q) - matchScore(a[0].name, q) || a[1] - b[1] || a[2] - b[2])
    .map((x) => ({ ...x[0], id: hitId(x[0]) })).slice(0, 20);
}

const settle = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }));

/** Films and shows for what you typed, best first (Wiki.search). */
export async function search(query) {
  const q = query.trim();
  if (!q) return [];
  const asks = [
    settle(fullText(`${q} hastemplate:"Infobox film"`, 'MOVIE')),
    settle(fullText(`${q} hastemplate:"Infobox television"`, 'TV')),
    settle(completion(q)),
  ];
  const r = respaced(q);
  if (r) asks.push(settle(fullText(r, null)));
  const mz = settle(mazeSearch(q));
  let wiki = await Promise.all(asks);
  const shows = await mz;
  if (wiki.every((x) => !x.ok) && !shows.ok) throw wiki[0].e;
  const vals = () => wiki.map((x) => (x.ok ? x.v : []));
  let merged = merge(q, vals(), shows.ok ? shows.v : []);
  if (merged.length < 3) {
    const f = fuzzy(q);
    if (f) {
      wiki = wiki.concat(await Promise.all([
        settle(fullText(`${f} hastemplate:"Infobox film"`, 'MOVIE')),
        settle(fullText(`${f} hastemplate:"Infobox television"`, 'TV')),
      ]));
      merged = merge(q, vals(), shows.ok ? shows.v : []);
    }
  }
  return merged;
}

// ---------- details ----------

function statements(claims, p) {
  const arr = Array.isArray(claims?.[p]) ? claims[p] : [];
  return arr.filter((s) => s.rank !== 'deprecated').sort((a, b) => (a.rank === 'preferred' ? 0 : 1) - (b.rank === 'preferred' ? 0 : 1));
}
const valueOf = (st) => st?.mainsnak?.datavalue?.value;
const qualifiers = (st, q) => (Array.isArray(st?.qualifiers?.[q]) ? st.qualifiers[q] : []).map((x) => x?.datavalue?.value).filter((v) => v != null);

function parseEntity(e) {
  const claims = e.claims || {};
  const values = (p) => statements(claims, p).map(valueOf).filter((v) => v && typeof v === 'object');
  const ids = (p) => values(p).map((v) => v.id).filter((id) => typeof id === 'string' && id.startsWith('Q'));
  const yrs = (p) => values(p).map((v) => parseInt(String(v.time || '').slice(1, 5), 10)).filter(Number.isFinite);
  const starts = [...yrs('P577'), ...yrs('P580')];
  const ends = yrs('P582');
  let runtime = null;
  for (const q of values('P2047')) {
    const amount = parseFloat(String(q.amount || '').replace(/^\+/, ''));
    if (!Number.isFinite(amount)) continue;
    const unit = String(q.unit || '').split('/').pop();
    const mins = unit === 'Q7727' ? amount : unit === 'Q25235' ? amount * 60 : unit === 'Q11574' ? amount / 60 : null;
    if (mins != null && Math.trunc(mins) > 0) { runtime = Math.trunc(mins); break; }
  }
  let seasons = null;
  for (const q of values('P2437')) {
    const v = parseFloat(String(q.amount || '').replace(/^\+/, ''));
    if (Number.isFinite(v)) { seasons = Math.trunc(v); break; }
  }
  return {
    label: e.labels?.en?.value || null,
    year: starts.length ? Math.min(...starts) : null,
    endYear: ends.length ? Math.max(...ends) : null,
    directors: ids('P57'), creators: ids('P170'), genres: ids('P136'),
    runtime, seasons: seasons > 0 ? seasons : null,
    countries: ids('P495'), languages: ids('P364'),
    cast: [...new Set(ids('P161'))].slice(0, 5),
  };
}

const REVIEWERS = { Q105584: 'Rotten Tomatoes', Q150248: 'Metacritic' };
function extras(e) {
  const claims = e.claims || {};
  const groups = {};
  for (const st of statements(claims, 'P444')) {
    const v = valueOf(st);
    if (typeof v !== 'string') continue;
    const site = REVIEWERS[qualifiers(st, 'P447').find((x) => x?.id)?.id];
    if (!site) continue;
    const when = qualifiers(st, 'P585').find((x) => x?.time)?.time || '';
    (groups[site] ||= []).push([v, when]);
  }
  const scores = ['Rotten Tomatoes', 'Metacritic'].filter((s) => groups[s]).map((site) => {
    let list = groups[site];
    if (site === 'Rotten Tomatoes') {
      const pct = list.filter(([v]) => /^\d+%$/.test(v.trim()));
      if (pct.length) list = pct;
    }
    const pick = list.reduce((a, b) => (b[1] > a[1] ? b : a));
    return { source: site, value: site === 'Metacritic' ? pick[0].split('/')[0].trim() : pick[0].trim() };
  });
  const string = (p) => statements(claims, p).map(valueOf).find((v) => typeof v === 'string') || '';
  const dates = (p) => statements(claims, p).map((st) => {
    const v = valueOf(st);
    if (!v || typeof v !== 'object') return null;
    const time = String(v.time || '').replace(/^\+/, '');
    const prec = v.precision ?? 11;
    const iso = prec >= 11 && prec <= 14 ? time.slice(0, 10) : prec === 10 ? time.slice(0, 7) : prec === 9 ? time.slice(0, 4) : null;
    if (!iso || iso.length < 4 || iso.startsWith('0000')) return null;
    return { iso, place: qualifiers(st, 'P291').find((x) => x?.id)?.id || null };
  }).filter(Boolean);
  let all = dates('P577');
  if (!all.length) all = dates('P580');
  const min = (xs) => (xs.length ? xs.reduce((a, b) => (b.iso < a.iso ? b : a)) : null);
  const released = (min(all.filter((d) => d.place === 'Q668')) || min(all.filter((d) => d.place === 'Q30')) || min(all))?.iso || '';
  return { scores, trailer: string('P1651'), imdb: string('P345'), released };
}

async function labels(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const o = await wd({ action: 'wbgetentities', props: 'labels', languages: 'en', ids: ids.slice(i, i + 50).join('|') });
    for (const [k, v] of Object.entries(o.entities || {})) if (v?.labels?.en?.value) out[k] = v.labels.en.value;
  }
  return out;
}

const cleanGenre = (l) => {
  const s = l.replace(/\s+(film|movie|television series|tv series|series|television program|anime)$/i, '').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : s;
};

async function page(title) {
  const o = await wp({
    action: 'query', formatversion: '2', redirects: '1', titles: title,
    prop: 'extracts|pageimages', exintro: '1', explaintext: '1', piprop: 'thumbnail', pithumbsize: '1000', pilicense: 'any',
  });
  const p = o?.query?.pages?.[0];
  if (!p) return { intro: '', poster: '' };
  return { intro: String(p.extract || '').trim(), poster: original(p.thumbnail?.source || '') };
}

/** Everything the phone saves for a new title (Wiki.details). */
export async function details(hit) {
  const id = hitId(hit);
  const now = Date.now();
  if (!hit.qid) {
    return {
      id, kind: hit.kind, name: hit.name, year: hit.year, poster: hit.poster, imdb: hit.imdb || '',
      genres: (hit.genres || []).slice(0, 3), endYear: hit.endYear ?? null, ongoing: !!hit.ongoing, runtime: hit.runtime ?? null,
      detailsV: DETAILS_V, detailsAt: now,
    };
  }
  const o = await wd({ action: 'wbgetentities', ids: hit.qid, props: 'claims|labels|sitelinks', languages: 'en', sitefilter: 'enwiki' });
  const entity = o.entities?.[hit.qid];
  if (!entity || entity.missing !== undefined) throw new Error('Not on Wikidata');
  const facts = parseEntity(entity);
  const extra = extras(entity);
  const refs = [...new Set([...facts.directors, ...facts.creators, ...facts.genres, ...facts.countries, ...facts.languages, ...facts.cast])];
  const names = refs.length ? await labels(refs) : {};
  const people = [...new Set(hit.kind === 'TV' ? (facts.creators.length ? facts.creators : facts.directors) : facts.directors)].slice(0, 3);
  const wiki = entity.sitelinks?.enwiki?.title || hit.wiki;
  let pg = null;
  try { pg = await page(wiki); } catch { pg = null; }
  const show = hit.kind === 'TV' ? await mazeByImdb(extra.imdb) : null;
  const uniq = (xs) => [...new Set(xs)];
  return {
    id,
    kind: hit.kind,
    name: facts.label || hit.name,
    year: facts.year ?? hit.year ?? null,
    qid: hit.qid,
    wiki,
    poster: show?.poster || pg?.poster || hit.poster || '',
    endYear: hit.kind === 'TV' && show?.ongoing !== true ? (show?.endYear ?? facts.endYear ?? null) : null,
    ongoing: show?.ongoing === true,
    credit: people.map((p) => names[p]).filter(Boolean).join(', '),
    people,
    // Top-billed cast (0.94): Wikidata's cast members in their listed order, up to five.
    cast: facts.cast.map((c) => names[c]).filter(Boolean),
    countries: uniq(facts.countries.map((c) => names[c]).filter(Boolean)),
    languages: uniq(facts.languages.map((c) => names[c]).filter(Boolean)),
    // A show's length is its average episode: TVmaze's, else Wikidata's (0.93.3).
    runtime: hit.kind === 'TV' ? (show?.runtime ?? hit.runtime ?? facts.runtime) : facts.runtime,
    seasons: facts.seasons,
    genres: uniq(facts.genres.map((g) => names[g] && cleanGenre(names[g])).filter(Boolean)).slice(0, 3),
    overview: pg?.intro || '',
    detailsV: DETAILS_V,
    scores: extra.scores,
    trailer: extra.trailer,
    imdb: extra.imdb,
    released: extra.released,
    detailsAt: now,
  };
}
