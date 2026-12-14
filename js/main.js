import * as Store from './store.js?v=8';
import * as Drive from './drive.js?v=8';
import * as Wiki from './wiki.js?v=8';
import { CLIENT_ID } from './config.js?v=8';
import * as Story from './story.js?v=8';
import * as Voice from './voice.js?v=8';
import {
  scoreText, years, part, progress, argb, axisLabel, today, ymd, dayToIso, isoToDay, epochDay, looksBackfilled, HEADLINE,
  ENERGY, SETUPS, ATTENTION, COMPANY, SETUP, FOCUS, WITH, NONE, placeOf, attentionOf, companyOf, lastSetup, howLine, notesOf, optLabel,
} from './model.js?v=8';

// ---------- little helpers ----------

const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = (s) => encodeURIComponent(s);
/** A URL for CSS url('…') inside a style attribute: no quote, bracket or backslash can end it early. */
const cssUrl = (u) => esc(String(u).replace(/['"()\\\s]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekday = (day) => DAYS[(((day + 4) % 7) + 7) % 7];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const I = {
  sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M7 12h10M10 17h4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6.5 4h11v16.5L12 16.8l-5.5 3.7z"/></svg>',
  bookmarked: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6.5 4h11v16.5L12 16.8l-5.5 3.7z"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5.5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="18.5" r="1.8"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="m8 2 4 4 4-4" stroke-linecap="round"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 3H8v2l1 1v5l-3 3v2h5v5l1 1 1-1v-5h5v-2l-3-3V6l1-1z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
  replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/></svg>',
  unbookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v16l-6-4-6 4z"/><path d="M9.5 10h5"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 18v3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.1 6.4 6.4 2.1-6.4 2.1L12 19.5l-2.1-6.4L3.5 11l6.4-2.1z"/></svg>',
  sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v3h3M4 13a8 8 0 0 0 14.6 4.5M20 20v-3h-3"/></svg>',
};

const prefs = (() => {
  const d = { diarySort: 'date', diaryView: 'list', wlKind: 'MOVIE', wlSort: 'added', wlView: 'list' };
  let p;
  try { p = { ...d, ...JSON.parse(localStorage.getItem('rivedi.ui') || '{}') }; } catch { p = d; }
  // Posters became the Gallery (app 0.93.5); the Watchlist's sort is Added, flipped for oldest first.
  if (p.diaryView === 'posters') p.diaryView = 'gallery';
  if (p.wlView === 'posters') p.wlView = 'gallery';
  if (p.wlSort === 'recent') p.wlSort = 'added';
  if (p.wlSort === 'oldest') p.wlSort = 'added-old';
  return p;
})();
const savePrefs = () => localStorage.setItem('rivedi.ui', JSON.stringify(prefs));

let toastTimer = null;
function toast(text, action) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${esc(text)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) el.querySelector('button').onclick = () => { el.remove(); action.run(); };
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), action ? 6000 : 3500);
}

// ---------- formatting ----------

function whenText(w, long = false) {
  if (w.precision === 'UNKNOWN') return 'Date unknown';
  const { y, m, d } = ymd(w.day);
  if (w.precision === 'YEAR') return `Sometime in ${y}`;
  if (long) return `${weekday(w.day)} ${d} ${MONTHS[m - 1]} ${y}`;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
function sinceText(ms) {
  const n = new Date(ms);
  const d = today() - epochDay(n.getFullYear(), n.getMonth() + 1, n.getDate());
  if (d <= 0) return 'Today';
  if (d === 1) return 'Yesterday';
  if (d < 14) return `${d}d`;
  if (d < 60) return `${Math.floor(d / 7)}w`;
  if (d < 365) return `${Math.floor(d / 30)}mo`;
  return `${Math.floor(d / 365)}y`;
}
function agoText(ms) {
  if (!ms) return 'Not synced yet';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 45) return 'Synced just now';
  if (s < 3600) return `Synced ${Math.round(s / 60)} min ago`;
  if (s < 86400) return `Synced ${Math.round(s / 3600)} h ago`;
  return `Synced ${sinceText(ms).toLowerCase()} ago`;
}
const pill = (t, cls = '') => (t == null ? '' : `<span class="pill ${cls}">${scoreText(t)}</span>`);
const tvMark = (t) => (t.kind === 'TV' ? `<span class="tv" title="Show">${I.tv}</span>` : '');
const runtime = (m) => (m == null ? '' : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : `${m}m`);

// Posters fade into place the first time they load; one already seen (a re-render, a sync) is simply there.
const seen = new Set();
window.__rivediSeen = seen;
const ONLOAD = `onload="this.classList.add('in');__rivediSeen.add(this.getAttribute('src'))"`;
const fadeCls = (url) => (seen.has(url) ? 'in' : '');

function thumb(t, cls = 'thumb') {
  if (!t.poster) return `<div class="${cls}"></div>`;
  return `<img class="${cls} fade ${fadeCls(t.poster)}" src="${esc(t.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" ${ONLOAD} onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'${cls}'}))">`;
}
function posterBox(t, extra = '') {
  const ph = `<div class="ph">${esc(t.name)}</div>`;
  const img = t.poster
    ? `<img class="fade ${fadeCls(t.poster)}" src="${esc(t.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" ${ONLOAD} onerror="this.remove()">`
    : '';
  return `<div class="poster">${img ? ph + img : ph}${extra}</div>`;
}
function nameWithPart(t, w) {
  const p = w ? part(w, t) : '';
  return `${esc(t.name)}${p ? ` · ${esc(p)}` : ''}`;
}
const matches = (t, q) => !q || Wiki.squash(t.name).includes(Wiki.squash(q)) || (t.credit && Wiki.squash(t.credit).includes(Wiki.squash(q)));

// ---------- routing ----------

function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').map(decodeURIComponent);
  const q = new URLSearchParams(qs || '');
  return { name: parts[0] || 'diary', a: parts[1] || '', b: parts[2] || '', q };
}
const go = (hash) => { location.hash = hash; };
const titleHref = (id) => `#/t/${enc(id)}`;

// ---------- shell ----------

let menuOpen = false;

function shell(content, tab) {
  const s = Drive.state;
  const syncCls = s.busy ? 'busy' : s.error ? 'err' : '';
  const syncTxt = s.busy ? 'Syncing…' : s.error ? s.error : s.needsToken ? 'Not syncing' : agoText(s.lastSync);
  const initial = (s.email || '?')[0].toUpperCase();
  const theme = document.documentElement.dataset.theme || 'dark';
  return `
  <header class="bar">
    <div class="bar-in">
      <a class="brand" href="#/diary"><img src="icon-512.png" alt=""><span>Rivedi</span></a>
      <nav class="tabs" data-seg="tabs">
        <span class="ind"></span>
        <a class="tab ${tab === 'diary' ? 'on' : ''}" href="#/diary">Diary</a>
        <a class="tab ${tab === 'watchlist' ? 'on' : ''}" href="#/watchlist">Watchlist</a>
      </nav>
      <div class="bar-end">
        ${s.needsToken
    ? '<button class="sync-reconnect" data-act="reconnect" aria-label="Reconnect to sync" title="Google ends a sign-in after an hour. Your edits wait here until you reconnect."><span class="dot"></span><span class="txt">Reconnect to sync</span><svg class="short" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 21v-5h-5"/></svg></button>'
    : `<span class="sync ${syncCls}" title="${esc(syncTxt)}"><span class="dot"></span><span class="txt">${esc(syncTxt.length > 44 ? `${syncTxt.slice(0, 42)}…` : syncTxt)}</span></span>`}
        <a class="btn primary small" href="#/add" title="Add a film or show (N)">${I.plus}<span class="add-label">Add</span></a>
        <button class="avatar" data-act="menu" aria-label="Account">${esc(initial)}</button>
      </div>
    </div>
    ${menuOpen ? `
    <div class="menu" role="menu">
      <div class="who">Synced with ${esc(s.email)}<br>Rivedi's private app folder in your Drive</div>
      <button data-act="sync-now">Sync now ${I.sync.replace('<svg', '<svg width="18" height="18"')}</button>
      <label class="toggle menu-row">Pure black<input type="checkbox" data-act="black" ${theme === 'black' ? 'checked' : ''}></label>
      <button data-act="sign-out">Sign out of this browser</button>
    </div>` : ''}
  </header>
  <main>${content}</main>`;
}

// ---------- Diary ----------

// The app's bands (Browse.Band): words, not ranges; the score is on every row.
function bandOf(t) {
  if (t == null) return 'Unrated';
  if (t >= 85) return 'Great';
  if (t >= 75) return 'Good';
  if (t >= 65) return 'Decent';
  return 'Weak';
}
const BAND_ORDER = ['Great', 'Good', 'Decent', 'Weak', 'Unrated'];
/** "December" this year, "October 2025" before it (Fmt.month). */
const monthLabel = (y, m) => (y === new Date().getFullYear() ? MONTHS_LONG[m - 1] : `${MONTHS_LONG[m - 1]} ${y}`);
const byScore = (a, b) => (Store.headline(b) ?? -1) - (Store.headline(a) ?? -1) || b.day - a.day || b.createdAt - a.createdAt;

function diaryGroups(list) {
  const groups = [];
  const at = new Map();
  const add = (k, w) => {
    if (!at.has(k)) { at.set(k, []); groups.push([k, at.get(k)]); }
    at.get(k).push(w);
  };
  if (prefs.diarySort === 'rating') {
    const sorted = [...list].sort(byScore);
    for (const b of BAND_ORDER) for (const w of sorted) if (bandOf(Store.headline(w)) === b) add(b, w);
    return groups;
  }
  for (const w of list) {
    if (w.precision === 'UNKNOWN') add('Date unknown', w);
    else if (w.precision === 'YEAR') add(`Sometime in ${ymd(w.day).y}`, w);
    else { const { y, m } = ymd(w.day); add(monthLabel(y, m), w); }
  }
  // Undated watches last: they could belong anywhere.
  const i = groups.findIndex((g) => g[0] === 'Date unknown');
  if (i >= 0) groups.push(groups.splice(i, 1)[0]);
  return groups;
}

/** The quiet count at the end of a list: "28 films · 2 shows", distinct titles. */
function countLine(titles) {
  const ids = new Set();
  let films = 0;
  let shows = 0;
  for (const t of titles) {
    if (ids.has(t.id)) continue;
    ids.add(t.id);
    if (t.kind === 'TV') shows++; else films++;
  }
  const parts = [films && plural(films, 'film', 'films'), shows && plural(shows, 'show', 'shows')].filter(Boolean);
  return parts.length ? `<p class="count">${parts.join(' · ')}</p>` : '';
}

/** One poster in the Gallery: the poster alone, filling its cell, small corners, nothing on or under it. */
function galleryTile(t, href, peekKey) {
  return `<a class="gtile" href="${href}" data-peek="${esc(peekKey)}" draggable="false">${posterBox(t)}</a>`;
}

function diaryList(q) {
  const list = Store.diary().filter((w) => matches(Store.title(w.titleId), q));
  if (!list.length) {
    return q ? `<div class="empty">Nothing in your diary matches “${esc(q)}”.</div>`
      : `<div class="empty"><div class="serif">Nothing logged yet</div>Log what you watch here or on your phone, and it shows up in both.</div>`;
  }
  const byRating = prefs.diarySort === 'rating';
  const end = q ? '' : countLine(list.map((w) => Store.title(w.titleId)));
  if (prefs.diaryView === 'gallery') {
    // Every poster in the sort's order, one wall: no headings, captions or scores (right-click or long-press for those).
    const order = byRating ? [...list].sort(byScore) : list;
    return `<div class="wall">${order.map((w) => galleryTile(Store.title(w.titleId), titleHref(w.titleId), `d:${w.id}`)).join('')}</div>${end}`;
  }
  return diaryGroups(list).map(([k, ws]) => `<div class="heading">${esc(k)}</div><div class="group">${ws.map((w) => {
    const t = Store.title(w.titleId);
    const sub = w.precision === 'DAY' ? (byRating ? whenText(w) : `${weekday(w.day)} ${ymd(w.day).d}`) : (byRating && w.precision === 'YEAR' ? String(ymd(w.day).y) : '');
    return `<a class="row" href="${titleHref(t.id)}" data-peek="d:${esc(w.id)}">${thumb(t)}<div class="body"><div class="name">${nameWithPart(t, w)}${tvMark(t)}</div>${sub ? `<div class="meta">${esc(sub)}</div>` : ''}</div><div class="slot">${pill(Store.headline(w))}</div></a>`;
  }).join('')}</div>`).join('') + end;
}

// ---------- the Diary's card slot (Spotlight.kt) ----------
//
// One card above the List, hidden while searching: something to do first (Memorable a few days on, then a score not
// given yet, both for watches in the last two weeks), else a memory (this day or week in an earlier year, one with a
// memo first; or a line you kept, the same one all day), else nothing. Only action cards can be hidden.

const spotHidden = (() => {
  try { return new Set(JSON.parse(localStorage.getItem('rivedi.spot') || '[]')); } catch { return new Set(); }
})();
function saveSpotHidden() {
  // Memories and lines are keyed by day: drop older days' keys so the set never grows without end.
  const d = `:${today()}`;
  for (const k of [...spotHidden]) if ((k.startsWith('memory:') || k.startsWith('line:')) && !k.endsWith(d)) spotHidden.delete(k);
  localStorage.setItem('rivedi.spot', JSON.stringify([...spotHidden]));
}

function yearsAgo(w) {
  const n = new Date().getFullYear() - ymd(w.day).y;
  return n === 1 ? 'A year ago' : `${n} years ago`;
}

function pickSpot() {
  const now = today();
  const diary = Store.diary();
  const ok = (sp) => !spotHidden.has(sp.key);
  const recent = diary.filter((w) => !w.watching && w.precision === 'DAY' && now - w.day >= 0 && now - w.day <= 14);
  for (const w of recent) {
    if (HEADLINE !== 'memorable' && w.scores.memorable == null && w.scores[HEADLINE] != null && now - w.day >= 2) {
      const sp = { kind: 'memorable', key: `memorable:${w.id}`, w, days: now - w.day };
      if (ok(sp)) return sp;
    }
  }
  for (const w of recent) {
    if (w.scores[HEADLINE] == null) {
      const sp = { kind: 'rate', key: `rate:${w.id}`, w, days: now - w.day };
      if (ok(sp)) return sp;
    }
  }
  // On this day in an earlier year; else the same week (three days either side).
  const { y, m, d } = ymd(now);
  const earlier = diary.filter((w) => !w.watching && w.precision === 'DAY' && ymd(w.day).y < y);
  let exact = true;
  let mem = earlier.filter((w) => { const o = ymd(w.day); return o.m === m && o.d === d; });
  if (!mem.length) {
    exact = false;
    mem = earlier.filter((w) => {
      const o = ymd(w.day);
      if (o.m === 2 && o.d === 29 && y % 4 !== 0) return false;
      return Math.abs(epochDay(y, o.m, o.d) - now) <= 3;
    });
  }
  mem.sort((a, b) => (b.memos.length > 0) - (a.memos.length > 0) || b.day - a.day);
  for (const w of mem) {
    const sp = { kind: 'memory', key: `memory:${w.id}:${now}`, w, exact };
    if (ok(sp)) return sp;
  }
  const lines = [];
  for (const t of Store.titleList()) for (const l of t.lines) lines.push([t, l]);
  if (lines.length) {
    lines.sort((a, b) => (a[1].id < b[1].id ? -1 : a[1].id > b[1].id ? 1 : 0));
    const [t, l] = lines[((now % lines.length) + lines.length) % lines.length];
    const sp = { kind: 'line', key: `line:${l.id}:${now}`, t, l };
    if (ok(sp)) return sp;
  }
  return null;
}

function spotCard() {
  const sp = pickSpot();
  if (!sp) return '';
  const t = sp.t || Store.title(sp.w.titleId);
  if (!t) return '';
  const glow = t.glow && t.glow.length ? `style="--glow:${argb(t.glow[0], 0.28)}"` : '';
  const art = t.poster ? `<img class="fade ${fadeCls(t.poster)}" src="${esc(t.poster)}" alt="" referrerpolicy="no-referrer" ${ONLOAD}>` : '';
  const shell = (body, href, close = false) => `<div class="hero-card" ${glow}>
    <a class="hc-link" href="${href}" aria-label="${esc(t.name)}"></a>
    <div class="hc-poster">${art}</div>
    <div class="hc-body">${body}</div>
    ${close ? `<button class="icon-btn hc-x" data-act="spot-hide" data-k="${esc(sp.key)}" aria-label="Hide this card">${I.x}</button>` : ''}
  </div>`;
  if (sp.kind === 'line') {
    return shell(`<div class="hc-label">A line you kept</div><div class="hc-name one">${esc(t.name)}</div><p class="hc-quote">“${esc(sp.l.text.trim())}”</p>`, titleHref(t.id));
  }
  if (sp.kind === 'memory') {
    const ago = yearsAgo(sp.w);
    const label = sp.exact ? ago : `This week, ${ago.charAt(0).toLowerCase()}${ago.slice(1)}`;
    return shell(`<div class="hc-label">${esc(label)}</div><div class="hc-name">${esc(t.name)}</div><div class="hc-meta"><span>${esc(heroDate(sp.w) || '')}</span>${pill(Store.headline(sp.w), 'solid')}</div>`, titleHref(t.id));
  }
  const ask = sp.kind === 'memorable' ? 'Still with you?' : 'No score yet';
  const ago = sp.days === 0 ? 'Today' : sp.days === 1 ? 'Yesterday' : `${sp.days} days ago`;
  return shell(`<div class="hc-label">${ask}</div><div class="hc-name">${esc(t.name)}</div><div class="hc-meta"><a class="btn primary small" href="#/log/edit/${enc(sp.w.id)}">Rate it</a><span>${ago}</span></div>`, titleHref(t.id), true);
}

/** The search field with its sort and view button at the far end (0.94.6–7): a plain icon mirroring the glass. */
function searchBar(placeholder, value, groups) {
  const opt = (k, v, l) => `<button role="menuitemradio" aria-checked="${prefs[k] === v}" data-act="pref" data-k="${k}" data-v="${v}">${l}${prefs[k] === v ? I.check : ''}</button>`;
  return `<div class="search">${I.search}<input id="q" type="search" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="off" aria-label="${esc(placeholder)}"><kbd>/</kbd>
    <details class="more sortmenu"><summary class="icon-btn" aria-label="Sort and view" title="Sort and view">${I.sort}</summary>
      <div class="menu" role="menu">${groups.map(([label, k, opts]) => `<div class="menu-label">${label}</div>${opts.map(([v, l]) => opt(k, v, l)).join('')}`).join('<div class="menu-sep"></div>')}</div>
    </details></div>`;
}

function diaryPage() {
  const q = state.diaryQuery;
  const y = new Date().getFullYear();
  let films = 0;
  const showSet = new Set();
  for (const w of Store.diary()) {
    if (w.precision === 'UNKNOWN' || ymd(w.day).y !== y) continue;
    const t = Store.title(w.titleId);
    if (t.kind === 'TV') showSet.add(t.id); else films++;
  }
  const shows = showSet.size;
  const gallery = prefs.diaryView === 'gallery';
  // The year line belongs to reading the diary (List); the Gallery is a wall right under the controls.
  const yearLine = !gallery && (films || shows)
    ? `<p class="subline">${[films && plural(films, 'film', 'films'), shows && plural(shows, 'show', 'shows')].filter(Boolean).map((s) => `<b>${s}</b>`).join(' · ')} in ${y}</p>`
    : '<p class="subline">&nbsp;</p>';
  return `<div class="narrow">
    <h1 class="page-title">Diary</h1>${yearLine}
    <div class="tools">
      ${searchBar(`Search ${plural(Store.diary().length, 'title', 'titles')}`, q, [['Sort by', 'diarySort', [['date', 'Date'], ['rating', 'Rating']]], ['View', 'diaryView', [['list', 'List'], ['gallery', 'Gallery']]]])}
    </div>
    <div id="spot">${gallery || q ? '' : spotCard()}</div>
    <div id="list" class="${gallery ? 'is-gallery' : ''}">${diaryList(q)}</div>
  </div>`;
}

// ---------- Watchlist ----------

const progressLabel = (p) => `S${p.season}${p.episode != null ? ` · E${p.episode}` : ''}`;

function wlList(q) {
  const kind = prefs.wlKind;
  const newest = prefs.wlSort !== 'added-old';
  const all = Store.watchlist().filter((t) => t.kind === kind && matches(t, q))
    .sort((a, b) => (newest ? b.watchlistAt - a.watchlistAt : a.watchlistAt - b.watchlistAt));
  // Pinned titles get their own place only newest first; oldest first they sit where they are.
  const pinned = newest ? all.filter((t) => t.pinnedAt != null).sort((a, b) => b.pinnedAt - a.pinnedAt) : [];
  const rest = newest ? all.filter((t) => t.pinnedAt == null) : all;
  const shelf = kind === 'TV' ? Store.shelf().filter((w) => matches(Store.title(w.titleId), q)) : [];
  const end = q ? '' : countLine([...shelf.map((w) => Store.title(w.titleId)), ...all]);

  if (!all.length && !shelf.length) {
    return q ? `<div class="empty">Nothing on your watchlist matches “${esc(q)}”.</div>`
      : `<div class="empty"><div class="serif">${kind === 'TV' ? 'No shows waiting' : 'No films waiting'}</div>Add what you hear about with <b>Add</b>, here or on your phone.</div>`;
  }

  if (prefs.wlView === 'gallery') {
    // What you're watching, then the watchlist in the sort's order: one wall, no headings or badges.
    return `<div class="wall">${[
      ...shelf.map((w) => galleryTile(Store.title(w.titleId), titleHref(w.titleId), `s:${w.id}`)),
      ...[...pinned, ...rest].map((t) => galleryTile(t, titleHref(t.id), `w:${t.id}`)),
    ].join('')}</div>${end}`;
  }

  const out = [];
  if (shelf.length) {
    out.push(`<div class="heading">Watching</div><div class="group">${shelf.map((w) => {
      const t = Store.title(w.titleId);
      return `<a class="row" href="${titleHref(t.id)}" data-peek="s:${esc(w.id)}">${thumb(t)}<div class="body"><div class="name">${esc(t.name)}</div><div class="meta">${progressLabel(progress(w))}</div></div><div class="end">${sinceText(w.updatedAt)}</div></a>`;
    }).join('')}</div>`);
  }
  const row = (t) => `<a class="row" href="${titleHref(t.id)}" data-peek="w:${esc(t.id)}">${thumb(t)}<div class="body"><div class="name">${esc(t.name)}</div><div class="meta">${esc(years(t))}</div></div><div class="end">${t.pinnedAt != null ? `<span class="pin" title="Pinned">${I.pin}</span>` : ''}</div></a>`;
  if (pinned.length) out.push(`<div class="heading">Pinned</div><div class="group">${pinned.map(row).join('')}</div>`);
  // Month headings, as in the Diary.
  const groups = [];
  for (const t of rest) {
    const d = new Date(t.watchlistAt);
    const k = monthLabel(d.getFullYear(), d.getMonth() + 1);
    if (!groups.length || groups[groups.length - 1][0] !== k) groups.push([k, []]);
    groups[groups.length - 1][1].push(t);
  }
  for (const [k, ts] of groups) out.push(`<div class="heading">${esc(k)}</div><div class="group">${ts.map(row).join('')}</div>`);
  return out.join('') + end;
}

function watchlistPage() {
  // Films | Shows as two tabs with counts (WatchlistScreen, 0.94.9): while searching, the counts are the matches in each.
  const q = state.wlQuery;
  const all = Store.watchlist().filter((t) => matches(t, q));
  const nFilms = all.filter((t) => t.kind === 'MOVIE').length;
  const nShows = all.filter((t) => t.kind === 'TV').length + Store.shelf().filter((w) => matches(Store.title(w.titleId), q)).length;
  return `<div class="narrow">
    <div class="title-line"><h1 class="page-title">Watchlist</h1><a class="btn tonal small" href="#/tonight" data-act="tonight-open">${I.spark}Tonight</a></div><p class="subline">&nbsp;</p>
    <div class="tools wl-tools">
      ${searchBar('Search your watchlist', state.wlQuery, [['Sort by', 'wlSort', [['added', 'Newest added'], ['added-old', 'Oldest added']]], ['View', 'wlView', [['list', 'List'], ['gallery', 'Gallery']]]])}
    </div>
    <div class="wl-tabs" data-seg="wlKind" role="tablist">${[['MOVIE', 'Films', nFilms], ['TV', 'Shows', nShows]].map(([v, l, n]) => `<button role="tab" aria-selected="${prefs.wlKind === v}" class="${prefs.wlKind === v ? 'on' : ''}" data-act="pref" data-k="wlKind" data-v="${v}">${l}<span class="n">${n}</span></button>`).join('')}</div>
    <div id="list" class="${prefs.wlView === 'gallery' ? 'is-gallery' : ''}">${wlList(state.wlQuery)}</div>
  </div>`;
}
const kind1 = (k) => (k === 'TV' ? 'show' : 'film');
const kindN = (k) => (k === 'TV' ? 'shows' : 'films');

// ---------- title page ----------

// The poster on stage (TitleScreen.StageHero, 0.94): one centred column, the poster's colour as a soft wash behind
// it that's gone by the ratings, then the genres in spaced caps, the name in the serif and the date line.

const DAY_LONG = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
/** "1 Apr 2011", "Apr 2011" or "2011" from the release date; else the year (TitlePage.date). */
function releaseText(t) {
  const r = t.released || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(r)) return DAY_LONG(r);
  if (/^\d{4}-\d{2}$/.test(r)) { const [y, m] = r.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; }
  if (/^\d{4}$/.test(r)) return r;
  return t.year != null ? String(t.year) : '';
}
/** Films "23 May 1980 · 2h 24m"; shows "2010 – 2017 · 4 seasons · 1h 28m episodes" (TitlePage.dateLine). */
function dateLine(t) {
  if (t.kind === 'TV') {
    const y = parseInt((t.released || '').slice(0, 4), 10) || t.year;
    const n = t.seasons || (t.seasonEpisodes || []).length || 0;
    return [y ? years({ ...t, year: y }) : '', n ? plural(n, 'season', 'seasons') : '', t.runtime ? `${runtime(t.runtime)} episodes` : ''].filter(Boolean);
  }
  return [releaseText(t), runtime(t.runtime)].filter(Boolean);
}
/** Tomatoes · Metacritic, only the ones there are (TitlePage.ratings; IMDb's ratings file is the phone's alone). */
function ratingsOf(t) {
  const by = (src) => (t.scores || []).find((x) => x.source === src && x.value);
  return [['Tomatoes', by('Rotten Tomatoes'), 'Rotten Tomatoes'], ['Metacritic', by('Metacritic'), 'Metacritic']]
    .filter(([, v]) => v).map(([label, v, src]) => [label, v.value, src]);
}
const google = (q) => `https://www.google.com/search?q=${enc(q)}`;

// The poster's colours (Glow.kt): the phone stores them on the title; for one it hasn't seen yet, they're read here
// from the poster itself, once, and kept in this browser only (never written to the title).
const glowCache = new Map(Object.entries(JSON.parse(localStorage.getItem('rivedi.glow') || '{}')));
function toneGlow(r, g, b) {
  // Never neon, bright enough to read as light (Glow.tone).
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255;
  let l = (max + min) / 2;
  let sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max !== min) {
    const d = max - min; const R = r / 255, G = g / 255, B = b / 255;
    h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  sat = Math.min(sat, 0.6); l = Math.min(Math.max(l, 0.42), 0.62);
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return (255 << 24) | (Math.round((r1 + m) * 255) << 16) | (Math.round((g1 + m) * 255) << 8) | Math.round((b1 + m) * 255);
}
function glowOf(t, then) {
  if (t.glow && t.glow.length) return t.glow;
  if (!t.poster) return [];
  const hit = glowCache.get(t.poster);
  if (hit) return hit;
  if (then) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = 12; c.height = 18;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 12, 18);
        const d = x.getImageData(0, 0, 12, 18).data;
        // The most colourful of the top half and the bottom half: the two colours the phone keeps.
        const best = (from, to) => { let pick = null, score = -1;
          for (let i = from * 48; i < to * 48; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; const v = Math.max(r, g, b) - Math.min(r, g, b) + (r + g + b) / 12; if (v > score) { score = v; pick = [r, g, b]; } }
          return pick; };
        const out = [best(0, 9), best(9, 18)].filter(Boolean).map(([r, g, b]) => toneGlow(r, g, b));
        glowCache.set(t.poster, out);
        localStorage.setItem('rivedi.glow', JSON.stringify(Object.fromEntries([...glowCache].slice(-300))));
        then(out);
      } catch { /* a poster without CORS: no glow */ }
    };
    img.src = t.poster;
  }
  return [];
}
const glowVars = (g) => (g.length ? `--g1:${argb(g[0], 1)};--g2:${argb(g[1] ?? g[0], 1)}` : '');

function stageHero(t) {
  const genres = genresOf(t).slice(0, 3);
  const line = dateLine(t);
  const g = glowOf(t, (c) => { const el = document.querySelector(`.stage[data-id="${CSS.escape(t.id)}"]`); if (el) { el.setAttribute('style', glowVars(c)); el.classList.add('lit'); } });
  return `<section class="stage ${g.length ? 'lit' : ''}" data-id="${esc(t.id)}" style="${glowVars(g)}">
    <div class="stage-glow" aria-hidden="true"></div>
    ${posterBox(t)}
    ${genres.length ? `<div class="stage-genres">${esc(genres.join(' · '))}</div>` : '<div class="stage-gap"></div>'}
    <h1 class="stage-name">${esc(t.name)}</h1>
    ${line.length ? `<div class="dateline">${line.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
  </section>`;
}
function ratingsStrip(t) {
  const r = ratingsOf(t);
  if (!r.length) return '';
  return `<div class="ratings">${r.map(([label, value, src]) => `<a href="${google([t.name, t.year, src].filter(Boolean).join(' '))}" target="_blank" rel="noopener" title="Search ${esc(src)}"><b>${esc(value)}</b><span>${esc(label)}</span></a>`).join('')}</div>`;
}
/** The top bar of a title: back; the watchlist bookmark and ⋮ (TitleBar). */
function titleBar(t, ws) {
  const onList = t.watchlistAt != null;
  const items = [
    t.trailer ? `<a href="https://www.youtube.com/watch?v=${esc(enc(t.trailer))}" target="_blank" rel="noopener">Trailer</a>` : '',
    onList ? `<button data-act="pin" data-id="${esc(t.id)}">${t.pinnedAt != null ? 'Unpin' : 'Pin to the top'}</button>` : '',
    t.wiki ? `<a href="https://en.wikipedia.org/wiki/${esc(enc(t.wiki.replace(/ /g, '_')))}" target="_blank" rel="noopener">Open on Wikipedia</a>` : '',
    ws.find((w) => !w.watching) ? `<a href="#/story/${enc(ws.find((w) => !w.watching).id)}">Share to story</a>` : '',
  ].filter(Boolean);
  return `<div class="title-bar">
    <a class="icon-btn" href="#/diary" data-act="back" aria-label="Back">${I.back}</a>
    <span class="grow"></span>
    <button class="icon-btn ${onList ? 'on' : ''}" data-act="${onList ? 'unlist' : 'list'}" data-id="${esc(t.id)}" aria-label="${onList ? 'Remove from watchlist' : 'Add to watchlist'}" title="${onList ? 'On your watchlist' : 'Add to watchlist'}">${onList ? I.bookmarked : I.bookmark}</button>
    ${items.length ? `<details class="more"><summary class="icon-btn" aria-label="More">${I.more}</summary><div class="menu">${items.join('')}</div></details>` : ''}
  </div>`;
}

const clock = (ms) => { const s2 = Math.round(ms / 1000); return `${Math.floor(s2 / 60)}:${String(s2 % 60).padStart(2, '0')}`; };
function memoHtml(m, key, removable = false) {
  const d = new Date(m.createdAt);
  const wave = m.wave && m.wave.length ? `<div class="wave" aria-hidden="true">${m.wave.map((v) => `<i style="height:${Math.max(8, v)}%"></i>`).join('')}</div>` : '<progress max="1" value="0"></progress>';
  return `<div class="memo" data-memo="${esc(m.file)}" id="memo-${key}">
    <button class="play" data-act="play" data-file="${esc(m.file)}" aria-label="Play">${I.play}</button>
    <div class="info"><div class="memo-top"><span>Voice memo · ${clock(m.durationMs)}${m.createdAt ? ` · ${d.getDate()} ${MONTHS[d.getMonth()]}` : ''}</span>
      ${removable ? `<button class="icon-btn small" data-act="memo-del" data-file="${esc(m.file)}" aria-label="Delete memo">${I.x}</button>` : ''}</div>
      ${wave}
      ${m.transcript ? `<div class="t">${esc(m.transcript)}</div>` : ''}
    </div><audio preload="none"></audio></div>`;
}

function watchCard(t, w) {
  const tags = [w.watching && w.stoppedAt == null ? '' : part(w, t), w.watching ? (w.stoppedAt != null ? 'Stopped' : '') : '', w.backfill ? 'From memory' : ''].filter(Boolean);
  // Lighter logging (0.93.16): the headline and Memorable only; older extra scores stay in the file, unshown.
  const memorable = HEADLINE !== 'memorable' ? w.scores.memorable : undefined;
  const lines = t.lines.filter((l) => l.watchId === w.id);
  const p = w.watching ? progress(w) : null;
  const shelf = w.watching && w.stoppedAt == null;
  const days = w.precision === 'DAY' ? today() - w.day : -1;
  const nudge = !w.watching && memorable == null && HEADLINE !== 'memorable' && days >= 2 && days <= 60;
  const how = howLine(w);
  const notes = notesOf(w);
  return `<div class="card">
    <div class="watch-head">
      <div><div class="when">${esc(shelf ? `Watching · ${progressLabel(p)}` : whenText(w, true))}</div>${tags.length || (p && !shelf) ? `<div class="tags">${esc([...(p && !shelf ? [progressLabel(p)] : []), ...tags].join(' · '))}</div>` : ''}</div>
      <div class="end">${pill(w.scores[HEADLINE], 'big')}${w.watching ? '' : `<a class="btn tonal small" href="#/story/${enc(w.id)}">Story</a><a class="btn tonal small" href="#/log/edit/${enc(w.id)}">Edit</a>`}</div>
    </div>
    ${memorable != null ? `<div class="scores"><span>Memorable<b>${scoreText(memorable)}</b></span></div>` : ''}
    ${shelf ? `<div class="part progress-actions">
      <button class="btn primary small" data-act="plus-one" data-id="${esc(w.id)}">${I.plus}1 episode</button>
      <a class="btn tonal small" href="#/log/finish/${enc(w.id)}">Finished it</a>
      <button class="btn text small" data-act="stop-watching" data-id="${esc(w.id)}">Stop watching</button>
    </div>` : ''}
    ${nudge ? `<div class="part"><a class="nudge" href="#/log/edit/${enc(w.id)}">How memorable was it? ›</a></div>` : ''}
    ${w.memos.length ? `<div class="part">${w.memos.map((m, i) => memoHtml(m, `${w.id}-${i}`)).join('')}</div>` : ''}
    ${w.thoughts ? `<div class="part"><div class="label">Thoughts</div><p class="words">${esc(w.thoughts)}</p></div>` : ''}
    ${w.why ? `<div class="part"><div class="label">Why this score</div><p>${esc(w.why)}</p></div>` : ''}
    ${lines.length ? `<div class="part"><div class="label">Lines</div>${lines.map((l) => `<p class="quote">“${esc(l.text)}”</p>${l.who ? `<div class="who">— ${esc(l.who)}</div>` : ''}`).join('<div style="height:10px"></div>')}</div>` : ''}
    ${notes || how ? `<div class="part details">${notes ? `<p>${esc(notes)}</p>` : ''}${how ? `<p>${esc(how)}</p>` : ''}</div>` : ''}
    ${w.line ? `<div class="part"><div class="label">On your story</div><p><i>“${esc(w.line)}”</i></p></div>` : ''}
  </div>`;
}

/** "On your watchlist since 3 March · 9 months" (Fmt.waiting). */
function waitingText(at) {
  const d = new Date(at); const now = new Date();
  const day = Math.floor((at - d.getTimezoneOffset() * 60000) / 864e5);
  const since = day === today() ? 'today' : day === today() - 1 ? 'yesterday'
    : `${d.getDate()} ${MONTHS_LONG[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}`;
  const months = (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth() - (now.getDate() < d.getDate() ? 1 : 0);
  const wait = months >= 24 ? ` · ${Math.floor(months / 12)} years` : months >= 12 ? ` · a year${months >= 18 ? ' and a half' : ''}` : months >= 2 ? ` · ${months} months` : months === 1 ? ' · a month' : '';
  return `On your watchlist since ${since}${wait}`;
}
/** When a watch was, for its card or row: "Fri 11 Dec 2026", "Watching since …", the part of a show, Rewatch (entryDate). */
function entryDate(t, w) {
  const date = w.watching && w.stoppedAt != null ? `Stopped at ${progressLabel(progress(w))}`
    : w.watching ? `Watching since ${whenText(w)}` : whenText(w, true);
  return [date, t.kind === 'TV' ? part(w, t) : '', isRewatch(w) ? 'Rewatch' : ''].filter(Boolean).join(' · ');
}
const firstLine = (w) => (w.why || w.thoughts || w.memos.map((m) => m.transcript).find(Boolean) || '').split('\n').map((x) => x.trim()).find(Boolean) || '';

function latestEntry(t, w) {
  const said = (w.why || w.thoughts || '').trim();
  return `<div class="entry-card">
    <a class="cover" href="#/entry/${enc(w.id)}" aria-label="Open this entry"></a>
    <div class="entry-head">${pill(Store.headline(w))}<span class="when">${esc(entryDate(t, w))}</span>
      ${w.watching ? '' : `<a class="round" href="#/story/${enc(w.id)}" aria-label="Share to story" title="Share to story">${I.share}</a>`}</div>
    ${said ? `<p class="said">${esc(said)}</p>` : ''}
    ${w.memos.length ? `<div class="memos">${w.memos.map((m, i) => memoHtml(m, `${w.id}-${i}`)).join('')}</div>` : ''}
  </div>`;
}
function entryRow(t, w) {
  const line = firstLine(w);
  return `<a class="entry-row" href="#/entry/${enc(w.id)}">${pill(Store.headline(w))}<span class="body"><span class="when">${esc(entryDate(t, w))}</span>${line ? `<span class="line">${esc(line)}</span>` : ''}</span><span class="chev">${I.chev}</span></a>`;
}
const spacedCaps = (text) => `<div class="caps">${esc(text)}</div>`;

function titlePage(id) {
  const t = Store.title(id);
  if (!t) return `<div class="empty"><div class="serif">Not in your journal</div>It may have been removed on another device. <a href="#/diary" style="color:var(--accent-text)">Back to the Diary</a></div>`;
  const ws = Store.watchesOf(t.id).slice().sort((a, b) => b.day - a.day || b.createdAt - a.createdAt);
  const onShelf = t.kind === 'TV' ? ws.find((w) => w.watching && w.stoppedAt == null) : null;
  const finished = ws.some((w) => !w.watching);
  const all = state.allEntries === t.id;
  const shown = all ? ws : ws.slice(0, 3);
  const cast = (t.cast || []).slice(0, 3);
  const credit = (t.credit || '').split(',').map((x) => x.trim()).filter(Boolean);
  const creditHtml = credit.map((n) => `<a href="${google(n)}" target="_blank" rel="noopener">${esc(n)}</a>`)
    .reduce((acc, x, i, arr) => acc + (i === 0 ? '' : i === arr.length - 1 ? ' and ' : ', ') + x, '');
  const lines = t.lines.slice().reverse();
  return `<div class="title-page">
    ${titleBar(t, ws)}
    ${stageHero(t)}
    <div class="stage-body">
      ${ratingsStrip(t)}
      <div class="primary-action ${ratingsOf(t).length ? '' : 'no-ratings'}">
        <a class="btn primary big" href="#/log/new/${enc(t.id)}">${ws.length ? I.replay : I.edit}${ws.length ? 'Log again' : 'Log it'}</a>
        ${t.kind === 'TV' && (onShelf || !finished) ? (onShelf
    ? `<button class="btn tonal big" data-act="plus-one" data-id="${esc(onShelf.id)}">${I.plus}1 episode</button>
        <div class="pa-row"><span>Watching · ${esc(progressLabel(progress(onShelf)))}</span><a href="#/log/finish/${enc(onShelf.id)}">Finished it</a><button data-act="stop-watching" data-id="${esc(onShelf.id)}">Stop watching</button></div>`
    : `<button class="btn tonal big" data-act="start-watching" data-id="${esc(t.id)}">${I.tv}Start watching</button>`) : ''}
        ${t.watchlistAt != null ? `<p class="waiting">${esc(waitingText(t.watchlistAt))}</p>` : ''}
      </div>
      ${ws.length ? `<section>${spacedCaps(`Your entries · ${ws.length}`)}
        ${shown.map((w, i) => (i === 0 ? latestEntry(t, w) : entryRow(t, w))).join('')}
        ${ws.length > 3 && !all ? `<button class="btn text show-all" data-act="all-entries" data-id="${esc(t.id)}">Show all ${ws.length}</button>` : ''}
      </section>` : ''}
      ${lines.length ? `<section>${spacedCaps(lines.length === 1 ? 'A line you kept' : `Lines you kept · ${lines.length}`)}
        <div class="plain">${lines.map((l) => `<div class="plain-row"><span class="quote">“${esc(l.text)}”</span>${l.who || l.note ? `<span class="sub">${esc([l.who ? `— ${l.who}` : '', l.note].filter(Boolean).join(' · '))}</span>` : ''}</div>`).join('')}</div>
      </section>` : ''}
      ${cast.length || credit.length ? `<section>${cast.length ? `${spacedCaps('Starring')}<div class="plain">${cast.map((n) => `<a class="plain-row" href="${google(n)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('')}</div>` : ''}
        ${credit.length ? `<p class="credit ${cast.length ? '' : 'alone'}">${t.kind === 'TV' ? 'Created by' : 'Directed by'} ${creditHtml}</p>` : ''}
      </section>` : ''}
      <a class="google-pill" href="${google([t.name, t.year, t.kind === 'TV' ? 'TV series' : ''].filter(Boolean).join(' '))}" target="_blank" rel="noopener">${I.search}Search on Google</a>
    </div>
  </div>`;
}

/** One entry on its own page (EntryPage, 0.94): the whole watch card. */
function entryPage(id) {
  const w = Store.watch(id);
  const t = w && Store.title(w.titleId);
  if (!w || !t) return '<div class="empty">This watch isn’t in your journal any more.</div>';
  return `<div class="narrow entry-page">
    <div class="small-bar"><a class="icon-btn" href="${titleHref(t.id)}" data-act="back" aria-label="Back">${I.back}</a><h1>${esc(t.name)}</h1></div>
    <div class="group">${watchCard(t, w)}</div>
  </div>`;
}

// ---------- the story card (StorySheet.kt) ----------

const storyOpt = (() => {
  const d = { template: 'POSTER', count: true, score: false, how: true, line: true };
  try { return { ...d, ...JSON.parse(localStorage.getItem('rivedi.story') || '{}') }; } catch { return d; }
})();
const saveStoryOpt = () => localStorage.setItem('rivedi.story', JSON.stringify(storyOpt));
let storyImg = { url: null, img: null };

function storyPage(id) {
  const w = Store.watch(id);
  const t = w && Store.title(w.titleId);
  if (!t) return '<div class="empty">This watch isn’t in your journal any more.</div>';
  const score = Store.headline(w);
  const how = howLine(w);
  const chips = [
    ['count', `${t.kind === 'TV' ? 'Show' : 'Film'} number`],
    score != null && ['score', axisLabel(HEADLINE)],
    how && ['how', 'How you watched'],
    w.line.trim() && ['line', 'Your line'],
  ].filter(Boolean);
  const canShare = !!navigator.canShare;
  return `<div class="narrow story-page">
    <a class="back" href="${titleHref(t.id)}" data-act="back">${I.back}Back</a>
    <h1 class="page-title">Share to your story</h1>
    <div class="story-body">
    <div class="story-wrap"><canvas id="story" width="1080" height="1920" aria-label="Story card for ${esc(t.name)}"></canvas></div>
    <div class="story-tools">
      <div class="seg" data-seg="storyTpl">${Story.TEMPLATES.map(([v, l]) => `<button class="${storyOpt.template === v ? 'on' : ''}" data-act="story-tpl" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="season-chips">${chips.map(([k, l]) => `<button class="${storyOpt[k] ? 'on' : ''}" data-act="story-opt" data-k="${k}" aria-pressed="${!!storyOpt[k]}">${esc(l)}</button>`).join('')}</div>
      <div class="story-actions">
        ${canShare ? `<button class="btn primary" data-act="story-share" data-id="${esc(w.id)}">Share</button>` : ''}
        <button class="btn ${canShare ? 'tonal' : 'primary'}" data-act="story-save" data-id="${esc(w.id)}">Save image</button>
      </div>
      <p class="hint">Your review is never on the card, only your story line if you wrote one.</p>
    </div>
    </div>
  </div>`;
}

function storyFacts(w, t) {
  const p = placeOf(w);
  const c = companyOf(w);
  const { y } = ymd(w.day);
  return {
    name: t.name,
    year: years(t),
    credit: (t.credit || '').split(', ').filter(Boolean).slice(0, 2).join(' & '),
    status: w.watching ? 'WATCHING' : isRewatch(w) ? 'REWATCHED' : 'WATCHED',
    scope: t.kind === 'TV' ? part(w, t) : '',
    number: storyOpt.count && w.precision !== 'UNKNOWN' ? yearNumber(w) : 0,
    kind: t.kind === 'TV' ? 'Show' : 'Film',
    date: w.precision === 'DAY' ? heroDate(w) : w.precision === 'YEAR' ? String(y) : '',
    dateYear: y,
    place: storyOpt.how ? p : null,
    company: storyOpt.how ? c : null,
    how: storyOpt.how ? Story.howLine(p, c) : '',
    score: storyOpt.score && Store.headline(w) != null ? scoreText(Store.headline(w)) : null,
    line: storyOpt.line ? w.line.trim() : '',
    seed: Story.hash(t.id + w.id),
  };
}

async function drawStory() {
  const r = route();
  const canvas = document.getElementById('story');
  const w = Store.watch(r.a);
  const t = w && Store.title(w.titleId);
  if (!canvas || !t) return;
  canvas.parentElement.classList.add('busy');
  await Story.fonts();
  if (storyImg.url !== t.poster) storyImg = { url: t.poster, img: await Story.loadPoster(t.poster) };
  if (!canvas.isConnected) return;
  Story.draw(canvas, storyOpt.template, storyFacts(w, t), storyImg.img);
  canvas.parentElement.classList.remove('busy');
}

function storyBlob() {
  const canvas = document.getElementById('story');
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
const storyName = (t) => `${t.name.replace(/[^A-Za-z0-9 _-]/g, '').trim() || 'Rivedi'}.png`;

// ---------- Tonight (ExploreScreen.kt) ----------
//
// Your library as a stage: one poster in the spotlight, the rest turning away to either side like a revolver's
// cylinder, endlessly round. Choose Unseen / Seen / Both, how long you have (films), films or shows, and moods.
// Not remembered: it opens on unseen films every time, because finding something new is the main job.

const GENRES = [
  [/science.?fiction|sci.?fi|cyberpunk|space opera|dystopi|post.?apocalyptic|time.?travel/i, 'Sci-fi'],
  [/action|superhero|martial arts|disaster/i, 'Action'], [/adventure|swashbuckl/i, 'Adventure'],
  [/animat|anime|stop.?motion/i, 'Animation'], [/comedy|sitcom|satir|parody|spoof|mockumentary/i, 'Comedy'],
  [/crime|gangster|heist|noir|detective|police|legal|courtroom|mafia/i, 'Crime'], [/documentar|docuseries/i, 'Documentary'],
  [/drama|coming.?of.?age|melodrama|tragedy/i, 'Drama'], [/family|children/i, 'Family'], [/fantasy|fairy|sword and sorcery/i, 'Fantasy'],
  [/histor|period|biograph|biopic|costume/i, 'History'], [/horror|slasher|zombie|vampire|monster/i, 'Horror'], [/music/i, 'Music'],
  [/mystery|whodunit/i, 'Mystery'], [/romance|romantic|love/i, 'Romance'], [/sport|boxing|football|cricket|baseball|basketball|racing/i, 'Sport'],
  [/thriller|suspense|psychological|spy|espionage|conspiracy/i, 'Thriller'], [/\bwar\b|military|anti.?war/i, 'War'], [/western/i, 'Western'],
];
/** Wikidata's fine genres folded into a short familiar list, in the title's own order (Genres.of). */
const genresOf = (t) => [...new Set((t.genres || []).flatMap((g) => GENRES.filter(([re]) => re.test(g)).map(([, n]) => n)))];

const TIMES = [['ANY', 'Any length'], ['UNDER_2H', 'Under 2h'], ['TWO_TO_3H', '2–3h'], ['OVER_3H', 'Over 3h']];
const fitsTime = (time, m) => time === 'ANY' || (m != null && (time === 'UNDER_2H' ? m >= 1 && m < 120 : time === 'TWO_TO_3H' ? m >= 120 && m <= 180 : m > 180));

/** Out yet? By the release date, else the year (Title.isOut). */
function isOut(t) {
  const r = t.released || '';
  let d = null;
  if (r.length >= 10) d = new Date(`${r.slice(0, 10)}T00:00:00`);
  else if (r.length === 7) d = new Date(`${r}-01T00:00:00`);
  else if (r.length === 4) d = new Date(`${r}-01-01T00:00:00`);
  if (d && !Number.isNaN(d.getTime())) return d.getTime() <= Date.now();
  return t.year == null || t.year <= new Date().getFullYear();
}

/** The episode after where you are (Shows.next). */
function nextEpisode(t, p) {
  if (p.episode == null) return p;
  const n = t.seasonEpisodes?.[p.season - 1] > 0 ? t.seasonEpisodes[p.season - 1] : null;
  const more = t.seasons != null ? p.season < t.seasons : true;
  return n != null && p.episode >= n && more ? { season: p.season + 1, episode: 1 } : { season: p.season, episode: p.episode + 1 };
}

const tonight = { pool: 'UNSEEN', kind: 'MOVIE', time: 'ANY', genres: new Set(), at: 0, spinning: false };

/** Everything on the watchlist or logged: seen once it has a finished watch; a show on the shelf is up next (library). */
function library() {
  const out = [];
  for (const t of Store.titleList()) {
    const ws = Store.watchesOf(t.id);
    if (t.watchlistAt == null && !ws.length) continue;
    const done = ws.filter((w) => !w.watching);
    const on = t.kind === 'TV' ? ws.find((w) => w.watching && w.stoppedAt == null) : null;
    const scored = done.find((w) => Store.headline(w) != null);
    out.push({ t, seen: !on && done.length > 0, score: scored ? Store.headline(scored) : null, last: done[0] || null, next: on ? nextEpisode(t, progress(on)) : null });
  }
  const unseen = out.filter((f) => !f.seen).sort((a, b) => (b.t.pinnedAt ?? -1) - (a.t.pinnedAt ?? -1) || (b.t.watchlistAt ?? 0) - (a.t.watchlistAt ?? 0) || a.t.name.localeCompare(b.t.name));
  const seen = out.filter((f) => f.seen).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.t.name.localeCompare(b.t.name));
  return tonight.pool === 'UNSEEN' ? unseen : tonight.pool === 'SEEN' ? seen : [...seen, ...unseen];
}

/** Narrowed by kind, what's out, moods and time; with shows, what you're watching first (explore). */
function explore(all, genres) {
  const time = tonight.kind === 'TV' ? 'ANY' : tonight.time;
  const out = all.filter((f) => f.t.kind === tonight.kind && (f.seen || f.next || isOut(f.t))
    && (!genres.size || genresOf(f.t).some((g) => genres.has(g))) && (f.t.kind === 'TV' || fitsTime(time, f.t.runtime)));
  return tonight.kind === 'TV' ? [...out.filter((f) => f.next), ...out.filter((f) => !f.next)] : out;
}

/** The mood tiles, biggest first, each fronted by your purest title for it, a different one where possible (moods). */
function moods(side) {
  const gs = new Map(side.map((f) => [f.t.id, genresOf(f.t)]));
  const groups = new Map();
  for (const f of side) for (const g of gs.get(f.t.id)) { if (!groups.has(g)) groups.set(g, []); groups.get(g).push(f.t); }
  const fits = (t, g) => gs.get(t.id)[0] === g || gs.get(t.id).length <= 2;
  const cand = new Map([...groups].map(([g, ts]) => {
    const ok = ts.filter((t) => t.poster && fits(t, g));
    const pool = g === 'Animation' ? ok : (ok.filter((t) => !gs.get(t.id).includes('Animation')).length ? ok.filter((t) => !gs.get(t.id).includes('Animation')) : ok);
    return [g, [...pool].sort((a, b) => (gs.get(a.id)[0] === g ? 0 : 1) - (gs.get(b.id)[0] === g ? 0 : 1) || gs.get(a.id).length - gs.get(b.id).length)];
  }));
  const used = new Set();
  const covers = new Map();
  [...cand].sort((a, b) => a[1].length - b[1].length || a[0].localeCompare(b[0])).forEach(([g, c]) => {
    const pick = c.find((t) => !used.has(t.id)) || c[0] || null;
    if (pick) used.add(pick.id);
    covers.set(g, pick);
  });
  return [...groups].map(([g, ts]) => ({ genre: g, count: ts.length, cover: covers.get(g) }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));
}

let stageList = [];

function tonightPage() {
  const all = library();
  const anything = Store.titleList().some((t) => t.watchlistAt != null || Store.watchesOf(t.id).length);
  const head = `<a class="back" href="#/watchlist" data-act="back">${I.back}Watchlist</a><h1 class="page-title">Tonight</h1>`;
  if (!anything) {
    return `<div class="narrow">${head}<div class="empty"><div class="serif">Nothing to choose from yet</div>What you add to your watchlist lands here, to pick from by mood and by how long you have.</div></div>`;
  }
  const side = explore(all, new Set());
  const ms = moods(side);
  // A mood you picked that no longer fits films-or-shows or the time drops out.
  for (const g of [...tonight.genres]) if (!ms.some((m) => m.genre === g)) tonight.genres.delete(g);
  stageList = explore(all, tonight.genres);
  if (tonight.at >= stageList.length) tonight.at = 0;
  const narrowing = tonight.kind !== 'MOVIE' || tonight.genres.size || tonight.time !== 'ANY' || tonight.pool !== 'UNSEEN';
  const menu = (k, label, on, opts, cur) => `<label class="menuchip ${on ? 'on' : ''}"><span>${esc(label)}</span>${I.down}
    <select data-tonight="${k}" aria-label="${esc(label)}">${opts.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  return `<div class="narrow tonight">
    <div class="tonight-glow" id="tonight-glow"></div>
    ${head}
    <div class="choices">
      ${menu('pool', { UNSEEN: 'Unseen', SEEN: 'Seen', BOTH: 'Both' }[tonight.pool], tonight.pool !== 'UNSEEN', [['UNSEEN', 'Unseen'], ['SEEN', 'Seen'], ['BOTH', 'Both']], tonight.pool)}
      ${tonight.kind !== 'TV' ? menu('time', tonight.time === 'ANY' ? 'Time' : TIMES.find(([v]) => v === tonight.time)[1], tonight.time !== 'ANY', TIMES, tonight.time) : ''}
      ${menu('kind', tonight.kind === 'TV' ? 'Shows' : 'Films', tonight.kind === 'TV', [['MOVIE', 'Films'], ['TV', 'Shows']], tonight.kind)}
      ${narrowing ? '<button class="btn text small" data-act="tonight-reset">Reset</button>' : ''}
    </div>
    ${stageList.length ? `<div class="stage" id="stage" tabindex="0" aria-label="Tonight: use the arrow keys to turn">
        <div class="cyl" id="cyl"></div>
        <button class="icon-btn stage-nav prev" data-act="stage-step" data-d="-1" aria-label="Previous">${I.back}</button>
        <button class="icon-btn stage-nav next" data-act="stage-step" data-d="1" aria-label="Next">${I.back}</button>
      </div>
      <div class="spot" id="spot-text"></div>
      <div class="spot-actions" id="spot-actions"></div>`
    : `<div class="empty">${tonight.pool === 'SEEN' ? 'Nothing you’ve seen fits these choices.' : 'Nothing on your watchlist fits these choices.'}</div>`}
    ${ms.length ? `<div class="mood-head"><span>Mood</span>${tonight.genres.size ? '<button class="btn text small" data-act="mood-clear">Clear</button>' : ''}</div>
      <div class="moods">${ms.map((m) => `<button class="mood ${tonight.genres.has(m.genre) ? 'on' : ''} ${tonight.genres.size && !tonight.genres.has(m.genre) ? 'dim' : ''}" data-act="mood" data-g="${esc(m.genre)}" aria-pressed="${tonight.genres.has(m.genre)}">
        ${m.cover ? `<img src="${esc(m.cover.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="mood-plain"></span>'}
        <span class="mood-label"><b>${esc(m.genre)}</b><span>${m.count}</span></span></button>`).join('')}</div>` : ''}
  </div>`;
}

/** Lays the cylinder out around tonight.at: the spotlight in front, neighbours turned away and pulled in. */
function placeStage(animate = true) {
  const cyl = document.getElementById('cyl');
  if (!cyl || !stageList.length) return;
  const n = stageList.length;
  const at = ((tonight.at % n) + n) % n;
  const reach = Math.min(3, Math.floor((n - 1) / 2));
  const want = new Map();
  for (let o = -reach; o <= reach; o++) want.set(((at + o) % n + n) % n, o);
  if (n === 2) { want.clear(); want.set(at, 0); want.set((at + 1) % 2, 1); }
  // Keep the poster elements that stay, so they glide; add the new ones at the far edge.
  const have = new Map([...cyl.children].map((el) => [Number(el.dataset.i), el]));
  for (const [i, el] of have) if (!want.has(i)) el.remove();
  for (const [i, o] of want) {
    let el = have.get(i);
    if (!el) {
      const f = stageList[i];
      el = document.createElement('a');
      el.className = 'chamber';
      el.dataset.i = String(i);
      el.href = titleHref(f.t.id);
      el.draggable = false;
      el.innerHTML = posterBox(f.t, f.seen && f.score != null ? pill(f.score, 'solid') : '');
      el.style.transition = 'none';
      el.style.transform = chamber(o + Math.sign(o || 1));
      el.style.opacity = '0';
      cyl.appendChild(el);
      void el.offsetWidth;
    }
    el.style.transition = animate && motionOK() ? '' : 'none';
    el.style.transform = chamber(o);
    el.style.opacity = String(Math.max(0, 1 - 0.45 * Math.min(Math.abs(o), 1.5) - (Math.abs(o) > 2 ? 0.3 : 0)));
    el.style.zIndex = String(10 - Math.abs(o));
    el.classList.toggle('front', o === 0);
    el.tabIndex = o === 0 ? 0 : -1;
  }
  const f = stageList[at];
  const t = f.t;
  const len = t.kind === 'TV' ? [t.seasons ? plural(t.seasons, 'season', 'seasons') : '', t.runtime ? `${runtime(t.runtime)} episodes` : ''].filter(Boolean).join(' · ') : runtime(t.runtime);
  const sub = f.next ? `Up next · S${f.next.season}${f.next.episode != null ? ` E${f.next.episode}` : ''}` : [years(t), len].filter(Boolean).join(' · ');
  const last = f.last && f.last.precision !== 'UNKNOWN' ? `last watched ${f.last.precision === 'YEAR' ? ymd(f.last.day).y : `${MONTHS[ymd(f.last.day).m - 1]} ${ymd(f.last.day).y}`}` : '';
  const seenLine = f.seen ? ['Seen', f.score != null ? scoreText(f.score) : '', last].filter(Boolean).join(' · ') : '';
  document.getElementById('spot-text').innerHTML = `<div class="spot-name">${esc(t.name)}</div><div class="spot-sub">${esc(sub)}</div>${seenLine ? `<div class="spot-seen">${esc(seenLine)}</div>` : ''}`;
  document.getElementById('spot-actions').innerHTML = `${f.seen ? `<a class="btn primary" href="#/log/new/${enc(t.id)}">${I.replay}Log a rewatch</a>` : ''}
    <button class="btn tonal" data-act="shuffle" ${n > 1 ? '' : 'disabled'}>${I.shuffle}Shuffle</button>`;
  const glow = document.getElementById('tonight-glow');
  if (glow) glow.style.setProperty('--glow', t.glow && t.glow.length ? argb(t.glow[0], 0.32) : 'rgba(226,149,122,.12)');
  document.querySelectorAll('.stage-nav').forEach((b) => { b.hidden = n < 2; });
}
const chamber = (o) => `translateX(${o * 62}%) translateZ(${-Math.abs(o) * 60}px) rotateY(${-o * 32}deg) scale(${1 - 0.2 * Math.min(Math.abs(o), 1.5)})`;

function turn(d, animate = true) {
  if (!stageList.length) return;
  tonight.at = (((tonight.at + d) % stageList.length) + stageList.length) % stageList.length;
  placeStage(animate);
}

/** Shuffle: a real spin, at least once round (a few chambers for a big set), slowing to land anywhere. */
function spin() {
  const n = stageList.length;
  if (n < 2 || tonight.spinning) return;
  if (n === 2) { turn(1); return; }
  if (!motionOK()) { turn(1 + Math.floor(Math.random() * (n - 1)), false); return; }
  const steps = Math.min(n, 12) + Math.floor(Math.random() * n);
  tonight.spinning = true;
  let k = 0;
  const tick = () => {
    if (!document.getElementById('cyl')) { tonight.spinning = false; return; }
    turn(1);
    k++;
    if (k >= steps) { tonight.spinning = false; return; }
    const p = k / steps;
    setTimeout(tick, 45 + 260 * p * p * p);
  };
  tick();
}

// Drag or swipe the stage, and the wheel sideways, to turn it; arrow keys too.
let drag = null;
document.addEventListener('pointerdown', (ev) => {
  const st = ev.target.closest('#stage');
  if (!st || ev.target.closest('button')) return;
  drag = { x: ev.clientX, moved: 0, id: ev.pointerId };
});
document.addEventListener('pointermove', (ev) => {
  if (!drag || ev.pointerId !== drag.id) return;
  const dx = ev.clientX - drag.x;
  if (Math.abs(dx) > 70) { turn(dx < 0 ? 1 : -1); drag.x = ev.clientX; drag.moved++; }
});
document.addEventListener('pointerup', () => { if (drag) setTimeout(() => { drag = null; }, 0); });
document.addEventListener('click', (ev) => {
  const ch = ev.target.closest('#cyl .chamber');
  if (!ch) return;
  if (drag?.moved) { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
  if (!ch.classList.contains('front')) {
    // A side poster comes round instead of opening.
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const n = stageList.length;
    let d = Number(ch.dataset.i) - tonight.at;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    turn(d);
  }
}, true);
let wheelAcc = 0;
document.addEventListener('wheel', (ev) => {
  if (!ev.target.closest?.('#stage') || Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
  ev.preventDefault();
  wheelAcc += ev.deltaX;
  if (Math.abs(wheelAcc) > 60) { turn(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; }
}, { passive: false });
document.addEventListener('keydown', (ev) => {
  if (route().name !== 'tonight' || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (ev.key === 'ArrowRight') { ev.preventDefault(); turn(1); }
  if (ev.key === 'ArrowLeft') { ev.preventDefault(); turn(-1); }
});
document.addEventListener('change', (ev) => {
  const k = ev.target.dataset?.tonight;
  if (!k) return;
  tonight[k] = ev.target.value;
  tonight.at = 0;
  render();
});

// ---------- search / add ----------

const hits = new Map(); // id → search hit
const detailsCache = new Map(); // id → details (fetched for a preview)
let searchSeq = 0;

function addPage() {
  return `<div class="narrow">
    <h1 class="page-title">What did you watch?</h1><p class="subline">Search Wikipedia and TVmaze for a film or a show.</p>
    <div class="tools"><label class="search">${I.search}<input id="add-q" type="search" placeholder="Film or show" value="${esc(state.addQuery)}" autocomplete="off" autofocus></label></div>
    <div id="results" class="results">${state.addResults || ''}</div>
  </div>`;
}

function resultsHtml(list, q) {
  if (!list.length) return `<div class="empty">Nothing found for “${esc(q)}”.</div>`;
  return `<div class="group">${list.map((h) => {
    const t = Store.title(h.id);
    const tag = t ? (t.watchlistAt != null ? 'On your watchlist' : Store.watchesOf(t.id).length ? 'In your diary' : 'In your journal') : '';
    return `<a class="row" href="${t ? titleHref(h.id) : `#/new/${enc(h.id)}`}">${thumb({ poster: h.poster })}<div class="body"><div class="name">${esc(h.name)}${h.kind === 'TV' ? `<span class="tv">${I.tv}</span>` : ''}</div><div class="desc">${esc(h.description)}</div></div>${tag ? `<span class="tag">${tag}</span>` : ''}</a>`;
  }).join('')}</div>`;
}

async function runSearch(q) {
  const seq = ++searchSeq;
  const box = document.getElementById('results');
  state.addQuery = q;
  if (!q.trim()) { state.addResults = ''; if (box) box.innerHTML = ''; return; }
  if (box) box.innerHTML = '<div class="spinner"></div>';
  try {
    const list = await Wiki.search(q);
    if (seq !== searchSeq) return;
    list.forEach((h) => hits.set(h.id, h));
    state.addResults = resultsHtml(list, q);
  } catch {
    if (seq !== searchSeq) return;
    state.addResults = '<div class="empty">Couldn’t reach Wikipedia or TVmaze. Check your connection and try again.</div>';
  }
  const b = document.getElementById('results');
  if (b) b.innerHTML = state.addResults;
}

async function previewDetails(id) {
  if (detailsCache.has(id)) return detailsCache.get(id);
  const h = hits.get(id);
  if (!h) return null;
  const d = await Wiki.details(h);
  detailsCache.set(id, d);
  return d;
}

function newPage(id) {
  if (Store.title(id)) { setTimeout(() => location.replace(titleHref(id)), 0); return ''; }
  const d = detailsCache.get(id);
  if (!d) {
    if (!hits.has(id)) return `<div class="empty">Search again to add this. <a href="#/add" style="color:var(--accent-text)">Search</a></div>`;
    previewDetails(id).then(() => { if (route().name === 'new') render(); }, () => {
      const m = document.querySelector('main');
      if (m && route().name === 'new') m.innerHTML = '<div class="empty">Couldn’t load its details. <a href="#/diary" data-act="back" style="color:var(--accent-text)">Back</a></div>';
    });
    return '<div class="spinner" style="margin-top:120px"></div>';
  }
  return `<div class="title-page">
    <div class="title-bar"><a class="icon-btn" href="#/add" data-act="back" aria-label="Back">${I.back}</a></div>
    ${stageHero({ ...d, id, lines: [] })}
    <div class="stage-body">
      ${ratingsStrip(d)}
      <div class="primary-action ${ratingsOf(d).length ? '' : 'no-ratings'}">
        <a class="btn primary big" href="#/log/new/${enc(id)}">${I.edit}Log it</a>
        <button class="btn tonal big" data-act="add-list" data-id="${esc(id)}">${I.bookmark}Add to watchlist</button>
      </div>
    </div>
  </div>`;
}

// ---------- the log ----------

let form = null;

function newForm(titleId, w) {
  const t = Store.title(titleId) || detailsCache.get(titleId);
  const d = ymd(w ? w.day : today());
  return {
    titleId,
    id: w ? w.id : null,
    kind: t?.kind || 'MOVIE',
    precision: w ? w.precision : 'DAY',
    date: w && w.precision === 'DAY' ? dayToIso(w.day) : dayToIso(today()),
    year: w && w.precision !== 'UNKNOWN' ? d.y : new Date().getFullYear(),
    backfill: w ? w.backfill : false,
    backfillTouched: !!w,
    whole: w ? w.whole : t?.kind === 'TV',
    seasons: w ? [...w.seasons] : [],
    scores: w ? { ...w.scores } : {},
    thoughts: w?.thoughts || '',
    mood: w?.mood || '',
    why: w?.why || '',
    energy: w?.energy || '',
    // A new log starts on the setup you picked last (0.93.19).
    place: w ? placeOf(w) : lastSetup([...Store.diary(), ...Store.shelf()]),
    focus: w ? attentionOf(w) : null,
    company: w ? companyOf(w) : null,
    placeTouched: false,
    focusTouched: false,
    companyTouched: false,
    revealed: new Set(),
    newMemos: new Map(),
    spokenLines: [],
    memos: [...(w?.memos || [])],
    confirmDelete: false,
    finish: false,
    createdAt: w ? w.createdAt : Date.now(),
  };
}

function formDay(f) {
  if (f.precision === 'DAY') return isoToDay(f.date);
  if (f.precision === 'YEAR') return epochDay(Number(f.year), 1, 1);
  return 0;
}

function nearest(axis, value, selfId) {
  // The films nearest this score (the phone's "ladder"): a reminder of what the number has meant before.
  const near = [];
  for (const w of Store.diary()) {
    if (w.id === selfId) continue;
    const s = w.scores[axis];
    if (s == null) continue;
    near.push([Math.abs(s - value), s, Store.title(w.titleId).name]);
  }
  near.sort((a, b) => a[0] - b[0]);
  const seen = new Set();
  const out = [];
  for (const [, s, n] of near) {
    if (seen.has(n)) continue;
    seen.add(n);
    out.push(`${n} ${scoreText(s)}`);
    if (out.length === 3) break;
  }
  return out.join(' · ');
}

/** The score (LogScreen.ScoreRow): unrated, a bar to tap where it belongs; rated, a slider in halves and − / + by a tenth. */
function rateField(axis, f) {
  const v = f.scores[axis];
  const set = v != null;
  const label = axis === 'memorable' ? 'How memorable was it?' : axisLabel(axis);
  return `<div class="field" data-axis="${esc(axis)}">
    <div class="rate-head"><span class="lab">${esc(label)}</span>${set ? `<span class="num">${scoreText(v)}</span>` : ''}</div>
    ${set ? `<div class="rate">
      <button class="round" data-act="score-step" data-axis="${esc(axis)}" data-d="-1" aria-label="A tenth less" ${v <= 10 ? 'disabled' : ''}>−</button>
      <input type="range" min="10" max="100" step="5" value="${v}" style="--p:${((v - 10) / 90) * 100}%" data-score="${esc(axis)}" aria-label="${esc(label)}" aria-valuetext="${scoreText(v)}">
      <button class="round" data-act="score-step" data-axis="${esc(axis)}" data-d="1" aria-label="A tenth more" ${v >= 100 ? 'disabled' : ''}>+</button>
    </div>
    <div class="ladder">${esc(nearest(axis, v, f.id))}</div>
    <button class="btn text small clear" data-act="score-clear" data-axis="${esc(axis)}">Clear</button>`
    : `<button class="tap-rate" data-act="score-tap" data-axis="${esc(axis)}" aria-label="Rate ${esc(label)}: click where it belongs, 1 on the left, 10 on the right"><span>1</span><b>Tap to rate</b><span>10</span></button>`}
  </div>`;
}

/** One optional choice from a few, as chips; the chosen one again clears it (LogScreen.OneTap). */
function oneTap(label, k, options, value) {
  return `<div class="onetap"><span class="lab">${esc(label)}</span><div class="season-chips">${options.map(([v, l]) => `<button class="${value === v ? 'on' : ''}" data-act="onetap" data-k="${k}" data-v="${esc(v)}" aria-pressed="${value === v}">${esc(l)}</button>`).join('')}</div></div>`;
}

/** Memorable is asked later: editing a dated watch two or more days on, or once it's been given. */
function askMemorable(f) {
  if (f.scores.memorable != null) return true;
  return !!f.id && !f.finish && f.precision === 'DAY' && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && today() - isoToDay(f.date) >= 2;
}

function logPage() {
  const f = form;
  const t = Store.title(f.titleId) || detailsCache.get(f.titleId);
  if (!t) return '<div class="empty">This title isn’t in your journal.</div>';
  const maxSeason = Math.max(t.seasons || 0, ...f.seasons, f.kind === 'TV' && !t.seasons ? 5 : 0);
  // Lighter logging (0.93.16): the headline alone; Memorable only later. Old extra scores stay in the file, unshown.
  const axes = [HEADLINE, ...(askMemorable(f) && HEADLINE !== 'memorable' ? ['memorable'] : [])];
  const showWhy = f.why.trim() || f.revealed.has('why');
  const showMood = f.mood.trim() || f.revealed.has('mood');
  const chips = [!showWhy && ['why', 'Why this score'], !showMood && ['mood', 'State of mind']].filter(Boolean);
  return `<div class="narrow">
    <a class="back" href="#/diary" data-act="back">${I.back}Cancel</a>
    <h1 class="page-title">${f.id && !f.finish ? 'Edit' : 'Log'}</h1>
    <div class="log-film">${t.poster ? `<div class="art" style="background-image:url('${cssUrl(t.poster)}')"></div><img src="${esc(t.poster)}" alt="" referrerpolicy="no-referrer">` : '<div class="noart"></div>'}
      <div><div class="n">${esc(t.name)}</div><div class="quiet">${esc([years(t), t.credit].filter(Boolean).join(' · '))}</div></div></div>

    <div class="fields">
      <div class="field"><span class="lab">When did you watch it?</span>
        <div class="inline">
          <div class="seg" data-seg="precision">${[['DAY', 'On a day'], ['YEAR', 'Sometime in'], ['UNKNOWN', 'Don’t remember']].map(([v, l]) => `<button class="${f.precision === v ? 'on' : ''}" data-act="precision" data-v="${v}">${l}</button>`).join('')}</div>
          ${f.precision === 'DAY' ? `<input type="date" data-f="date" value="${esc(f.date)}" max="${dayToIso(today())}" style="width:auto">` : ''}
          ${f.precision === 'YEAR' ? `<input type="number" data-f="year" value="${esc(f.year)}" min="1900" max="${new Date().getFullYear()}" style="width:110px">` : ''}
        </div>
        <div style="margin-top:14px"><label class="toggle"><input type="checkbox" data-f="backfill" ${f.backfill ? 'checked' : ''}> From memory <span class="quiet" style="font-size:13px">— logged well after watching</span></label></div>
      </div>
      ${f.kind === 'TV' ? `<div class="field"><span class="lab">How much of it</span>
        <label class="toggle"><input type="checkbox" data-f="whole" ${f.whole ? 'checked' : ''}> The whole show</label>
        ${f.whole ? '' : `<div class="season-chips">${Array.from({ length: maxSeason || 1 }, (_, i) => i + 1).map((s) => `<button class="${f.seasons.includes(s) ? 'on' : ''}" data-act="season" data-v="${s}">S${s}</button>`).join('')}</div>`}
      </div>` : ''}
    </div>

    <div class="talk">
      <div class="talk-title">${f.memos.length ? 'Say more' : 'Talk about it'}</div>
      ${Voice.canRecord ? `<button class="mic" data-act="talk" aria-label="Record a voice memo">${I.mic}</button>
        <div class="talk-hint">${Voice.canTranscribe ? 'Your words go into Thoughts as you speak. Start with “quote” to keep a line.' : 'This browser can’t write down what you say, but the memo is kept.'}</div>`
    : '<div class="talk-hint">This browser can’t record.</div>'}
      ${f.memos.length ? `<div class="memos">${f.memos.map((m, i) => memoHtml(m, `log-${i}`, true)).join('')}</div>` : ''}
    </div>

    <div class="fields">
      ${axes.map((a) => rateField(a, f)).join('')}
    </div>

    <div class="group-title">If you like</div>
    <div class="fields">
      <div class="field"><label for="f-thoughts">Thoughts</label><textarea id="f-thoughts" data-f="thoughts" rows="4" placeholder="What stayed with you">${esc(f.thoughts)}</textarea>
        ${showWhy ? `<label for="f-why" style="margin-top:16px">Why this score</label><textarea id="f-why" class="plain" data-f="why" data-opt="why" rows="2" placeholder="What earned it, what held it back">${esc(f.why)}</textarea>` : ''}
        ${showMood ? `<label for="f-mood" style="margin-top:16px">State of mind</label><input id="f-mood" type="text" data-f="mood" data-opt="mood" value="${esc(f.mood)}" placeholder="How you were, going in">` : ''}
        ${chips.length ? `<div class="opt-chips">${chips.map(([k, l]) => `<button class="btn tonal small" data-act="reveal" data-k="${k}">${I.plus}${l}</button>`).join('')}</div>` : ''}
        <div class="hint">Kept a line? Say “quote” first while you talk, or add it on your phone in Rewind → Lines.</div>
      </div>
    </div>

    <div class="group-title">How you watched</div>
    <div class="fields">
      <div class="field">
        ${oneTap('Energy', 'energy', ENERGY.map((k) => [k, optLabel(k)]), f.energy || null)}
        ${oneTap('Setup', 'place', SETUPS, f.place)}
        ${oneTap('Attention', 'focus', ATTENTION, f.focus)}
        ${oneTap('With', 'company', COMPANY.map(([k, l]) => [k, l]), f.company)}
      </div>
    </div>

    <div class="savebar">
      ${f.confirmDelete ? `<div class="confirm grow"><span class="grow">Delete this watch${f.memos.length ? ' and its voice memos' : ''}?</span><button class="btn text small" data-act="del-no">Keep</button><button class="btn primary small" data-act="del-yes">Delete</button></div>`
    : `${f.id && !f.finish ? '<button class="btn danger" data-act="del-ask">Delete</button>' : ''}<span class="grow"></span><a class="btn text" href="#/diary" data-act="back">Cancel</a><button class="btn primary" data-act="save">${f.id && !f.finish ? 'Save' : 'Save to diary'}</button>`}
    </div>
  </div>`;
}

// ---------- Talk about it: the recording view (LogScreen's RecordingView) ----------

let talking = null; // { rec, file, words, partial, timer, layer }

function appendThought(seg) {
  const m = Voice.SPOKEN_LINE.exec(seg);
  if (m) {
    const tx = m[1].replace(Voice.END_QUOTE, '').trim().replace(/^["“”]+|["“”]+$/g, '').trim();
    if (tx) form.spokenLines.push(tx.charAt(0).toUpperCase() + tx.slice(1));
    return 'line';
  }
  const s2 = seg.trim();
  if (!s2) return null;
  const sentence = s2.charAt(0).toUpperCase() + s2.slice(1);
  const cur = form.thoughts.trimEnd();
  form.thoughts = !cur ? sentence : /[.!?]$/.test(cur) ? `${cur} ${sentence}` : `${cur}. ${sentence}`;
  return 'thought';
}

async function startTalk() {
  if (talking || !form) return;
  const t = Store.title(form.titleId) || detailsCache.get(form.titleId);
  const target = form;
  const words = [];
  const layer = document.createElement('div');
  layer.className = 'rec-layer';
  const g = t?.glow && t.glow.length ? argb(t.glow[0], 0.4) : 'rgba(226,149,122,.22)';
  layer.innerHTML = `<div class="rec-glow" style="--glow:${g}"></div>
    <div class="rec-in">
      <div class="rec-name">${esc(t?.name || '')}</div>
      <div class="rec-time" id="rec-time">0:00</div>
      <div class="rec-wave" id="rec-wave">${'<i></i>'.repeat(40)}</div>
      <div class="rec-words" id="rec-words" aria-live="polite"><span class="quiet">${Voice.canTranscribe ? 'Listening…' : 'Recording. This browser can’t write down what you say.'}</span></div>
      <div class="rec-note" id="rec-note"></div>
      <div class="rec-actions"><button class="btn tonal" data-act="talk-pause">Pause</button>
        <button class="mic stop" data-act="talk-stop" aria-label="Stop recording">${I.stop}</button><span class="rec-spacer"></span></div>
    </div>`;
  const showWords = (partial = '') => {
    const el = layer.querySelector('#rec-words');
    if (!words.length && !partial) return;
    el.innerHTML = `${words.map((w) => `<span>${esc(w)}</span>`).join(' ')} <span class="partial">${esc(partial)}</span>`;
    el.scrollTop = el.scrollHeight;
  };
  const rec = new Voice.Recorder({
    onLevel: (v) => {
      const bars = layer.querySelectorAll('#rec-wave i');
      if (!bars.length) return;
      for (let i = 0; i < bars.length - 1; i++) bars[i].style.height = bars[i + 1].style.height;
      bars[bars.length - 1].style.height = `${Math.max(6, Math.round(v * 100))}%`;
    },
    onPartial: (p) => showWords(p),
    onSegment: (seg) => {
      if (form !== target) return;
      const kind = appendThought(seg);
      if (!kind) return;
      words.push(kind === 'line' ? `“${seg.trim()}”` : seg.trim());
      if (talking) talking.text = `${talking.text ? `${talking.text} ` : ''}${seg.trim()}`;
      else {
        // Words that arrive after Stop still reach the memo and Thoughts.
        const m = target.memos[target.memos.length - 1];
        if (m && target.newMemos.has(m.file)) m.transcript = `${m.transcript ? `${m.transcript} ` : ''}${seg.trim()}`;
        if (route().name === 'log') { const ta = document.querySelector('[data-f=thoughts]'); if (ta) { ta.value = target.thoughts; autosize(ta); } }
      }
      showWords();
    },
    onError: (msg) => { const n = layer.querySelector('#rec-note'); if (n) n.textContent = msg; },
  });
  try {
    await rec.start();
  } catch (e) {
    toast(e?.name === 'NotAllowedError' ? 'Rivedi needs the microphone: allow it in the address bar' : 'Couldn’t start the microphone');
    return;
  }
  document.body.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('open'));
  const note = layer.querySelector('#rec-note');
  if (rec.mode === 'service') note.textContent = 'Your browser’s speech service writes this down (Chrome: Google; Safari: Apple). The audio stays in your Drive.';
  if (rec.mode === 'local') note.textContent = 'Written down on this device.';
  talking = { rec, text: '', layer, timer: setInterval(() => { const el = layer.querySelector('#rec-time'); if (el) el.textContent = clock(rec.elapsedMs); }, 250) };
}

async function stopTalk() {
  if (!talking) return;
  const { rec, layer, timer } = talking;
  clearInterval(timer);
  const text = talking.text;
  talking = null;
  const out = await rec.stop();
  layer.classList.remove('open');
  setTimeout(() => layer.remove(), 220);
  if (!form) return;
  if (out) {
    const file = `${crypto.randomUUID()}.${out.ext}`;
    form.newMemos.set(file, out.blob);
    form.memos.push({ file, durationMs: out.durationMs, createdAt: Date.now(), wave: out.wave, transcript: text });
  } else {
    toast('Too short to keep');
  }
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && talking) { ev.preventDefault(); stopTalk(); return; }
  if (ev.key === 'Escape') document.querySelector('.dialog-layer')?.remove();
});
window.addEventListener('hashchange', () => { if (talking) stopTalk(); });

/** What the log holds, to tell whether anything changed since it opened. */
const formShape = (f) => JSON.stringify([f.precision, f.date, f.year, f.backfill, f.whole, f.seasons, f.scores, f.thoughts.trim(), f.mood.trim(), f.why.trim(),
  f.energy, f.place, f.focus, f.company, f.memos.map((m) => m.file), f.spokenLines]);
const formChanged = () => !!form && form.shape !== formShape(form);

function showKeys() {
  document.querySelector('.dialog-layer')?.remove();
  const d = document.createElement('div');
  d.className = 'dialog-layer';
  const k = [['/', 'Search the list'], ['N', 'Add a film or show'], ['D', 'Diary'], ['W', 'Watchlist'], ['T', 'Tonight'], ['← →', 'Turn Tonight’s stage'],
    ['Ctrl / ⌘ + Enter', 'Save a log'], ['Esc', 'Close, or stop recording'], ['Right-click', 'A poster or row’s quick window']];
  d.innerHTML = `<div class="dialog keys" role="dialog" aria-modal="true" aria-labelledby="keys-t"><h2 id="keys-t">Keyboard</h2>
    <dl>${k.map(([a, b]) => `<dt><kbd>${esc(a)}</kbd></dt><dd>${esc(b)}</dd>`).join('')}</dl>
    <div class="dialog-actions"><button class="btn primary" data-act="discard-no">Done</button></div></div>`;
  d.addEventListener('click', (ev) => { if (ev.target === d) d.remove(); });
  document.body.appendChild(d);
}

function askDiscard() {
  document.querySelector('.dialog-layer')?.remove();
  const recorded = form.newMemos.size > 0;
  const d = document.createElement('div');
  d.className = 'dialog-layer';
  d.innerHTML = `<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">Discard this log?</h2>
    <p>${recorded ? 'The voice memos you just recorded will be deleted too.' : 'Your changes won’t be saved.'}</p>
    <div class="dialog-actions"><button class="btn text" data-act="discard-no">Keep editing</button><button class="btn primary" data-act="discard-yes">Discard</button></div>
  </div>`;
  d.addEventListener('click', (ev) => { if (ev.target === d) d.remove(); });
  document.body.appendChild(d);
  d.querySelector('[data-act=discard-no]').focus();
}

function refreshBackfill() {
  if (form.backfillTouched) return;
  form.backfill = looksBackfilled(formDay(form), form.precision, form.id ? form.createdAt : Date.now());
  const box = document.querySelector('[data-f=backfill]');
  if (box) box.checked = form.backfill;
}

function saveLog() {
  const f = form;
  if (f.precision === 'DAY' && !/^\d{4}-\d{2}-\d{2}$/.test(f.date)) { toast('Pick a day, or choose “Sometime in”'); return; }
  if (f.precision === 'YEAR' && !(Number(f.year) >= 1888 && Number(f.year) <= new Date().getFullYear())) { toast('That year doesn’t look right'); return; }
  if (f.kind === 'TV' && !f.whole && !f.seasons.length) { toast('Pick a season, or choose the whole show'); return; }
  if (!Store.title(f.titleId)) {
    const d = detailsCache.get(f.titleId);
    if (!d) { toast('Search for it again'); return; }
    Store.addTitle(d);
  }
  const edit = {
    id: f.id,
    titleId: f.titleId,
    day: formDay(f),
    precision: f.precision,
    seasons: f.kind === 'TV' && !f.whole ? [...f.seasons].sort((a, b) => a - b) : [],
    whole: f.kind === 'TV' ? f.whole : false,
    scores: Object.fromEntries(Object.entries(f.scores).filter(([, v]) => v != null)),
    thoughts: f.thoughts.trim(),
    mood: f.mood.trim(),
    why: f.why.trim(),
    energy: f.energy || '',
    backfill: f.backfill,
  };
  // Setup / Attention / With: a new watch stores only what was picked; an edit stores what changed (clearing one an older
  // watch read from its old setup stores "none", so that doesn't show through again).
  const context = {};
  if (f.place != null || f.placeTouched) context[SETUP] = f.place ?? NONE;
  if (f.focus != null || f.focusTouched) context[FOCUS] = f.focus ?? NONE;
  if (f.company != null || f.companyTouched) context[WITH] = f.company ?? NONE;
  if (f.id) {
    const was = Store.watch(f.id);
    if (was && !f.placeTouched && placeOf(was) === f.place) delete context[SETUP];
    if (was && !f.focusTouched && attentionOf(was) === f.focus) delete context[FOCUS];
    if (was && !f.companyTouched && companyOf(was) === f.company) delete context[WITH];
  }
  if (Object.keys(context).length) edit.context = context;
  const before = f.id ? Store.watch(f.id) : null;
  if (!before || before.memos.map((m) => m.file).join() !== f.memos.map((m) => m.file).join() || f.newMemos.size) edit.memos = f.memos;
  if (!f.id) edit.episodes = '';
  if (f.finish) edit.watching = false;
  // Lines you said ("quote, …") join the ones this watch already keeps.
  let lines;
  if (f.spokenLines.length) {
    const kept = (Store.title(f.titleId)?.lines || []).filter((l) => f.id && l.watchId === f.id).map((l) => ({ id: l.id, text: l.text, who: l.who }));
    lines = [...kept, ...f.spokenLines.map((text) => ({ id: crypto.randomUUID(), text, who: '' }))];
  }
  for (const m of f.memos) {
    const blob = f.newMemos.get(m.file);
    if (blob) Store.keepMemo(m.file, blob).then(() => Drive.soon());
  }
  Store.saveWatch(edit, lines);
  if (f.spokenLines.length) toast(`${plural(f.spokenLines.length, 'line', 'lines')} kept`);
  const id = f.titleId;
  form = null;
  toast(f.id && !f.finish ? 'Saved' : 'Logged');
  location.replace(titleHref(id));
}

// ---------- sign in ----------

function welcomePage(err = '') {
  return `<div class="welcome"><div class="glow"></div><div class="welcome-in">
    <img src="icon-512.png" alt="">
    <h1>Rivedi</h1>
    <p>Your watch journal, on a bigger screen. Sign in with the Google account your phone syncs to, and your diary and watchlist come straight from your Drive.</p>
    ${CLIENT_ID ? '<button class="btn primary" data-act="connect" style="height:48px;padding:0 26px;font-size:16px">Continue with Google</button>' : '<p class="err">This site isn’t connected to Google yet.</p>'}
    ${err ? `<div class="err">${esc(err)}</div>` : ''}
    <p class="fine">Rivedi only sees its own hidden folder in your Drive, never your other files. Nothing goes to any other server.</p>
  </div></div>`;
}

// ---------- render ----------

const state = { diaryQuery: '', wlQuery: '', addQuery: '', addResults: '', welcomeError: '' };

function render() {
  if (!Drive.connected()) {
    document.title = 'Rivedi';
    app.innerHTML = welcomePage(state.welcomeError);
    return;
  }
  const r = route();
  let content = '';
  let tab = '';
  let title = 'Rivedi';
  switch (r.name) {
    case 'watchlist': tab = 'watchlist'; content = watchlistPage(); title = 'Watchlist · Rivedi'; break;
    case 't': {
      content = titlePage(r.a);
      const t = Store.title(r.a);
      if (t) title = `${t.name} · Rivedi`;
      break;
    }
    case 'entry': {
      content = entryPage(r.a);
      const w = Store.watch(r.a);
      const t = w && Store.title(w.titleId);
      if (t) title = `${t.name} · Rivedi`;
      break;
    }
    case 'add': content = addPage(); title = 'Add · Rivedi'; break;
    case 'story': content = storyPage(r.a); title = 'Story · Rivedi'; break;
    case 'tonight': tab = 'watchlist'; content = tonightPage(); title = 'Tonight · Rivedi'; break;
    case 'new': content = newPage(r.a); break;
    case 'log': {
      if (r.a === 'new') {
        if (!form || form.titleId !== r.b || form.id) { form = newForm(r.b, null); form.shape = formShape(form); }
      } else if (r.a === 'edit' || r.a === 'finish') {
        const w = Store.watch(r.b);
        if (!w) { content = '<div class="empty">This watch isn’t in your journal any more.</div>'; break; }
        if (!form || form.id !== w.id || !!form.finish !== (r.a === 'finish')) {
          form = newForm(w.titleId, w);
          form.shape = formShape(form);
          if (r.a === 'finish') {
            // Finished it: today, the whole show (LogScreen's finish).
            const t = Store.title(w.titleId);
            Object.assign(form, { finish: true, precision: 'DAY', date: dayToIso(today()), backfill: false, backfillTouched: false,
              whole: t?.kind === 'TV' ? true : form.whole, seasons: t?.kind === 'TV' ? [] : form.seasons });
          }
        }
      }
      content = form ? logPage() : '';
      title = `${form?.id ? 'Edit' : 'Log'} · Rivedi`;
      break;
    }
    default: tab = 'diary'; content = diaryPage(); title = 'Diary · Rivedi';
  }
  if (r.name !== 'log') form = null;
  document.title = title;
  const y = window.scrollY;
  app.innerHTML = shell(content, tab);
  state.lastRoute = state.lastRoute || '';
  const key = location.hash;
  const entering = state.lastRoute !== key;
  // Lists keep their place when you come back to them; everything else opens at its top (0.94.7).
  if (entering) window.scrollTo(0, ['diary', 'watchlist'].includes(r.name) || r.name === '' ? (scrollAt.get(key) || 0) : 0); else window.scrollTo(0, y);
  state.lastRoute = key;
  slideSegs();
  if (entering || state.animateNext) enter(document.querySelector('main'));
  document.querySelector('main')?.classList.toggle('flown', !!state.flying);
  state.animateNext = false;
  if (r.name === 'story') drawStory();
  if (r.name === 'tonight') placeStage(false);
  if (r.name === 'add') {
    const inp = document.getElementById('add-q');
    inp?.focus();
    inp?.setSelectionRange(inp.value.length, inp.value.length);
  }
  onScroll();
}

// ---------- motion ----------

const motionOK = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A page or list arriving: it fades up, its rows and posters following one after another. */
function enter(root) {
  if (!root || !motionOK()) return;
  root.classList.remove('entering');
  void root.offsetWidth;
  let i = 0;
  root.querySelectorAll('.row, .tile, .card, .fields > .field, .heading, .group-title').forEach((el) => {
    if (el.getBoundingClientRect().top > window.innerHeight + 200) return; // below the fold: just there
    el.style.setProperty('--i', String(Math.min(i++, 16)));
  });
  root.classList.add('entering');
  clearTimeout(root.__enterTimer);
  root.__enterTimer = setTimeout(() => root.classList.remove('entering'), 1200);
}

/** Segmented pills and the tab underline slide from where they were to the chosen option. */
const segAt = new Map();
function slideSegs() {
  document.querySelectorAll('[data-seg]').forEach((seg) => {
    let ind = seg.querySelector(':scope > .ind');
    if (!ind) {
      ind = document.createElement('span');
      ind.className = 'ind';
      seg.prepend(ind);
    }
    const on = seg.querySelector(':scope > .on');
    if (!on) { ind.style.opacity = '0'; segAt.delete(seg.dataset.seg); return; }
    ind.style.opacity = '';
    const box = { x: on.offsetLeft, w: on.offsetWidth };
    const key = seg.dataset.seg;
    const was = segAt.get(key);
    const put = (b) => { ind.style.transform = `translateX(${b.x}px)`; ind.style.width = `${b.w}px`; };
    ind.style.transition = 'none';
    put(was && motionOK() ? was : box);
    if (was && motionOK() && (was.x !== box.x || was.w !== box.w)) {
      void ind.offsetWidth;
      ind.style.transition = '';
      put(box);
    } else {
      requestAnimationFrame(() => { ind.style.transition = ''; });
    }
    segAt.set(key, box);
  });
}
window.addEventListener('resize', () => { segAt.clear(); slideSegs(); });
// A ⋮ or sort menu closes on a click anywhere else, or Escape.
document.addEventListener('click', (ev) => {
  document.querySelectorAll('details.more[open]').forEach((d) => { if (!d.contains(ev.target) || ev.target.closest('.menu a, .menu button')) d.open = false; });
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') document.querySelectorAll('details.more[open]').forEach((d) => { d.open = false; }); });
document.fonts?.ready.then(() => { segAt.clear(); slideSegs(); });

// ---------- the long-press window (app 0.93.11, Peek.kt) ----------
//
// The poster (or row) stays where it is and lifts a little, with a cream outline and its own glow; everything else
// blurs and darkens; a window opens above or below it with the details and three buttons. It opens only on a
// right-click or a long-press (never on hover), and stays open until you click away, scroll or press Escape.

let peek = null;

/** Watched before? Films: any earlier watch. Shows: an earlier watch of the same season(s) (Store.isRewatch). */
const coversSame = (a, b) => (a.whole && b.whole) || (a.whole ? b.seasons.length > 0 : b.whole ? a.seasons.length > 0 : a.seasons.some((s) => b.seasons.includes(s)));
function isRewatch(w) {
  const tv = Store.title(w.titleId)?.kind === 'TV';
  return Store.watchesOf(w.titleId).some((o) => !o.watching && o.id !== w.id && (o.day < w.day || (o.day === w.day && o.createdAt < w.createdAt)) && (!tv || coversSame(o, w)));
}
/** Which film (or show) of its year this watch is, counting dated finished watches in order; 0 when it can't say. */
function yearNumber(w) {
  if (w.precision !== 'DAY' || w.watching) return 0;
  const kind = Store.title(w.titleId)?.kind;
  const y = ymd(w.day).y;
  const list = Store.diary().filter((o) => o.precision === 'DAY' && !o.watching && Store.title(o.titleId)?.kind === kind && ymd(o.day).y === y)
    .sort((a, b) => a.day - b.day || a.createdAt - b.createdAt);
  return list.findIndex((o) => o.id === w.id) + 1;
}
function heroDate(w) {
  if (w.precision === 'DAY') { const { d, m, y } = ymd(w.day); return `${d} ${MONTHS[m - 1]} ${y}`; }
  if (w.precision === 'YEAR') return String(ymd(w.day).y);
  return null;
}
/** year · director · runtime; shows: run · creators · "8 seasons · 22m" (Peek.peekMeta). */
function peekMeta(t) {
  const len = t.kind === 'TV' ? [t.seasons ? plural(t.seasons, 'season', 'seasons') : '', runtime(t.runtime)].filter(Boolean).join(' · ') : runtime(t.runtime);
  return [years(t), t.credit, len].filter(Boolean).join(' · ');
}

function peekContent(key) {
  const [kind, id] = [key.slice(0, 1), key.slice(2)];
  if (kind === 'd') {
    const w = Store.watch(id);
    const t = w && Store.title(w.titleId);
    if (!t) return null;
    const p = part(w, t);
    const v = Store.headline(w);
    const date = heroDate(w);
    return {
      t, name: t.name + (p ? ` · ${p}` : ''), meta: peekMeta(t),
      yours: v == null && !date ? '' : `${pill(v)}${date ? `<span class="muted">${isRewatch(w) ? 'Rewatched' : 'Watched'} ${esc(date)}</span>` : ''}`,
      actions: [
        { label: 'Story', icon: I.open, run: () => go(`#/story/${enc(w.id)}`) },
        { label: 'Edit', icon: I.edit, run: () => go(`#/log/edit/${enc(w.id)}`) },
        { label: 'Log again', icon: I.replay, run: () => go(`#/log/new/${enc(t.id)}`) },
      ],
    };
  }
  if (kind === 'w') {
    const t = Store.title(id);
    if (!t) return null;
    const added = new Date(t.watchlistAt);
    return {
      t, name: t.name, meta: peekMeta(t),
      yours: `<span class="muted">Added ${added.getDate()} ${MONTHS[added.getMonth()]} ${added.getFullYear()}</span>`,
      actions: [
        { label: t.pinnedAt != null ? 'Unpin' : 'Pin', icon: I.pin, run: () => actions.pin({ dataset: { id: t.id } }) },
        { label: 'Log', icon: I.edit, style: 'primary', run: () => go(`#/log/new/${enc(t.id)}`) },
        { label: 'Remove', icon: I.unbookmark, style: 'destructive', collapses: true, run: () => actions.unlist({ dataset: { id: t.id } }) },
      ],
    };
  }
  if (kind === 's') {
    const w = Store.watch(id);
    const t = w && Store.title(w.titleId);
    if (!t) return null;
    const since = sinceText(w.updatedAt).toLowerCase();
    return {
      t, name: t.name, meta: peekMeta(t),
      yours: `<span>At ${progressLabel(progress(w))}<span class="muted"> · moved on ${since === 'today' || since === 'yesterday' ? since : `${since} ago`}</span></span>`,
      actions: [
        { label: '+1 episode', icon: I.plus, run: () => {
          const r = Store.plusOne(w.id);
          if (r) toast(`At ${progressLabel(r)}`, { label: 'Undo', run: () => Store.editWatch(w.id, r.undo) });
        } },
        { label: 'Log', icon: I.edit, style: 'primary', run: () => go(`#/log/finish/${enc(w.id)}`) },
        { label: 'Remove', icon: I.x, style: 'destructive', collapses: true, run: () => {
          Store.editWatch(w.id, { stoppedAt: Date.now() });
          toast(`Stopped watching ${t.name}`, { label: 'Undo', run: () => Store.editWatch(w.id, { stoppedAt: null }) });
        } },
      ],
    };
  }
  return null;
}

function openPeek(el, key) {
  closePeek(true);
  const c = peekContent(key);
  if (!c) return;
  const r = el.getBoundingClientRect();
  const poster = el.classList.contains('gtile');
  // The poster's glow (worked out on the phone), else coral: a halo behind the poster, a faint tint on the window.
  const g = c.t.glow && c.t.glow.length ? c.t.glow[0] : 0xFFE2957A;
  const layer = document.createElement('div');
  layer.className = 'peek-layer';
  layer.style.setProperty('--halo', argb(g, 0.45));
  layer.style.setProperty('--tint', argb(g, 0.16));

  const lift = el.cloneNode(true);
  lift.classList.add('peek-lift', poster ? 'is-poster' : 'is-row');
  lift.removeAttribute('data-peek');
  Object.assign(lift.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  lift.querySelectorAll('img').forEach((i) => i.classList.add('in'));

  // A Diary row gets the action pill (0.94.1): it already shows the name, date and score. Other rows get a compact
  // window with one line of what the row doesn't show; posters get the full window.
  const pillMode = !poster && key[0] === 'd';
  const compact = !poster && !pillMode;
  const win = document.createElement('div');
  if (pillMode) {
    win.innerHTML = `<div class="pk-actions">${c.actions.map((a, i) => `<button class="pk-btn ${a.style || ''}" data-i="${i}">${a.icon}<span>${esc(a.label)}</span></button>`).join('')}</div>`;
  } else {
    win.innerHTML = `${compact ? '' : `<div class="pk-name">${esc(c.name)}</div>`}${c.meta ? `<div class="pk-meta">${esc(c.meta)}</div>` : ''}
    ${c.yours && !compact ? `<div class="pk-yours">${c.yours}</div>` : ''}
    <div class="pk-actions">${c.actions.map((a, i) => `<button class="pk-btn ${a.style || ''}" data-i="${i}">${a.icon}<span>${esc(a.label)}</span></button>`).join('')}</div>`;
  }

  layer.innerHTML = '<div class="peek-back"></div>';
  layer.append(lift, win);
  document.body.appendChild(layer);

  win.className = `peek-win${pillMode ? ' actpill' : compact ? ' compact' : ''}`;
  const width = Math.min(440, window.innerWidth - 32);
  if (!pillMode) win.style.width = `${width}px`;
  const w0 = pillMode ? win.offsetWidth : width;
  win.style.left = `${Math.max(16, Math.min(r.left + r.width / 2 - w0 / 2, window.innerWidth - w0 - 16))}px`;
  const h = win.offsetHeight;
  // Posters: above the pressed one in the lower half of the screen, else below. The pill: above, unless there's no room.
  const barBottom = document.querySelector('.bar')?.getBoundingClientRect().bottom ?? 0;
  const below = pillMode ? r.top - 10 - h < barBottom + 8 : r.top + r.height / 2 < window.innerHeight / 2;
  win.className = `peek-win ${below ? 'below' : 'above'}${pillMode ? ' actpill' : compact ? ' compact' : ''}`;
  const gap = pillMode ? 10 : 14;
  const top = below ? r.bottom + gap : r.top - gap - h;
  win.style.top = `${Math.max(16, Math.min(top, window.innerHeight - h - 16))}px`;

  const openedAt = Date.now();
  peek = { layer, lift, key };
  requestAnimationFrame(() => layer.classList.add('open'));

  win.addEventListener('click', (ev) => {
    const b = ev.target.closest('.pk-btn');
    if (!b) return;
    const a = c.actions[Number(b.dataset.i)];
    if (a.collapses) {
      lift.classList.add('collapsing');
      setTimeout(() => { closePeek(true); a.run(); }, 180);
    } else {
      closePeek(true);
      a.run();
    }
  });
  lift.addEventListener('click', (ev) => {
    // A long-press on a touch screen ends with a click on the poster that just lifted: not an open.
    if (Date.now() - openedAt < 450) { ev.preventDefault(); return; }
    // Tap the poster for its page (0.93.11).
    ev.preventDefault();
    closePeek(true);
    go(titleHref(c.t.id));
  });
  layer.querySelector('.peek-back').addEventListener('click', () => closePeek());
  layer.addEventListener('contextmenu', (ev) => { ev.preventDefault(); closePeek(); });
}

function closePeek(now = false) {
  if (!peek) return;
  const { layer } = peek;
  peek = null;
  if (now || !motionOK()) { layer.remove(); return; }
  layer.classList.remove('open');
  setTimeout(() => layer.remove(), 220);
}

document.addEventListener('contextmenu', (ev) => {
  const el = ev.target.closest('[data-peek]');
  if (!el || ev.shiftKey) return; // Shift + right-click keeps the browser's own menu
  ev.preventDefault();
  openPeek(el, el.dataset.peek);
});
window.addEventListener('scroll', () => { if (peek) closePeek(); }, { passive: true });
window.addEventListener('resize', () => closePeek(true));
window.addEventListener('hashchange', () => closePeek(true));
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && peek) closePeek(); });

/** Only the list under a search box, so typing keeps focus. */
function renderList() {
  const r = route();
  const box = document.getElementById('list');
  if (!box) return;
  box.innerHTML = r.name === 'watchlist' ? wlList(state.wlQuery) : diaryList(state.diaryQuery);
  if (r.name === 'watchlist') {
    // The tab counts follow the search.
    const fresh = new DOMParser().parseFromString(watchlistPage(), 'text/html');
    fresh.querySelectorAll('.wl-tabs .n').forEach((n, i) => { const el = document.querySelectorAll('.wl-tabs .n')[i]; if (el) el.textContent = n.textContent; });
  }
  const spot = document.getElementById('spot');
  if (spot) spot.innerHTML = state.diaryQuery || prefs.diaryView === 'gallery' ? '' : spotCard();
}

function onScroll() {
  document.querySelector('.bar')?.classList.toggle('scrolled', window.scrollY > 4);
}

// ---------- events ----------

let player = null; // { audio, el }

async function play(btn) {
  const wrap = btn.closest('.memo');
  const audio = wrap.querySelector('audio');
  if (player && player.audio !== audio) {
    player.audio.pause();
  }
  if (!audio.paused) { audio.pause(); return; }
  try {
    if (!audio.src) {
      btn.innerHTML = '<span class="spinner" style="width:16px;height:16px;margin:0;border-width:2px"></span>';
      const fresh = form?.newMemos?.get(btn.dataset.file);
      audio.src = fresh ? URL.createObjectURL(fresh) : await Drive.memoUrl(btn.dataset.file);
      const bar = wrap.querySelector('progress');
      const bars = [...wrap.querySelectorAll('.wave i')];
      // The progress: the bar fills, or the waveform lights up from the left.
      const show = (x) => {
        if (bar) bar.value = x;
        bars.forEach((el, i) => el.classList.toggle('done', (i + 0.5) / bars.length <= x));
      };
      audio.ontimeupdate = () => { if (audio.duration && Number.isFinite(audio.duration)) show(audio.currentTime / audio.duration); };
      audio.onplay = () => { btn.innerHTML = I.pause; };
      audio.onpause = () => { btn.innerHTML = I.play; };
      audio.onended = () => { btn.innerHTML = I.play; show(0); };
      audio.onerror = () => { btn.innerHTML = I.play; toast('This browser can’t play that memo (try Chrome or Firefox)'); };
    }
    player = { audio };
    await audio.play();
  } catch (e) {
    btn.innerHTML = I.play;
    if (e?.name !== 'AbortError') toast(e?.name === 'NotSupportedError' ? 'This browser can’t play that memo (try Chrome or Firefox)' : (e?.message || 'Couldn’t play it'));
  }
}

const actions = {
  async connect() {
    state.welcomeError = '';
    try {
      await Drive.connect({ consent: true });
      render();
      await Drive.sync().catch(() => {});
    } catch (e) {
      state.welcomeError = e.message;
      render();
    }
  },
  async reconnect() {
    try {
      await Drive.connect();
      await Drive.sync().catch(() => {});
    } catch (e) {
      toast(e.message);
    }
  },
  menu() { menuOpen = !menuOpen; render(); },
  async 'sync-now'() {
    menuOpen = false;
    if (!Drive.hasToken()) return actions.reconnect();
    render();
    await Drive.sync().catch(() => {});
  },
  black(el) {
    const on = el.checked;
    document.documentElement.classList.add('theming');
    document.documentElement.dataset.theme = on ? 'black' : 'dark';
    document.querySelector('meta[name=theme-color]').content = on ? '#000000' : '#0F0F11';
    localStorage.setItem('rivedi.theme', on ? 'black' : 'dark');
    setTimeout(() => document.documentElement.classList.remove('theming'), 400);
  },
  async 'sign-out'() {
    menuOpen = false;
    const n = await Drive.unsynced();
    if (n && !window.confirm(`${plural(n, 'edit hasn’t', 'edits haven’t')} reached Drive yet and will be lost. Sign out anyway?`)) { render(); return; }
    await Drive.signOut();
    go('#/diary');
    render();
  },
  pref(el) {
    prefs[el.dataset.k] = el.dataset.v;
    savePrefs();
    const y = window.scrollY;
    render();
    enter(document.getElementById('list'));
    window.scrollTo(0, Math.min(y, document.querySelector('.tools')?.offsetTop ?? 0));
  },
  pin(el) {
    const t = Store.title(el.dataset.id);
    const on = t.pinnedAt == null;
    Store.setPinned(t.id, on);
    toast(on ? 'Pinned' : 'Unpinned', { label: 'Undo', run: () => Store.setPinned(t.id, !on) });
  },
  unlist(el) {
    const id = el.dataset.id;
    const t = Store.title(id);
    const { watchlistAt, pinnedAt } = t;
    Store.setWatchlist(id, false);
    toast(`Removed ${t.name}`, { label: 'Undo', run: () => Store.restoreWatchlist(id, watchlistAt, pinnedAt) });
  },
  'start-watching'(el) {
    const id = Store.startWatching(el.dataset.id);
    const w = id && Store.watch(id);
    if (w) toast(`Watching · ${progressLabel(progress(w))}`);
  },
  'all-entries'(el) {
    state.allEntries = el.dataset.id;
    render();
  },
  'plus-one'(el) {
    const r = Store.plusOne(el.dataset.id);
    if (r) toast(`At ${progressLabel(r)}`, { label: 'Undo', run: () => Store.editWatch(el.dataset.id, r.undo) });
  },
  'stop-watching'(el) {
    const w = Store.watch(el.dataset.id);
    const t = w && Store.title(w.titleId);
    if (!t) return;
    Store.editWatch(w.id, { stoppedAt: Date.now() });
    toast(`Stopped watching ${t.name}`, { label: 'Undo', run: () => Store.editWatch(w.id, { stoppedAt: null }) });
  },
  'story-tpl'(el) {
    storyOpt.template = el.dataset.v;
    saveStoryOpt();
    el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el));
    slideSegs();
    drawStory();
  },
  'story-opt'(el) {
    const k = el.dataset.k;
    storyOpt[k] = !storyOpt[k];
    saveStoryOpt();
    el.classList.toggle('on', storyOpt[k]);
    el.setAttribute('aria-pressed', String(storyOpt[k]));
    drawStory();
  },
  async 'story-save'(el) {
    const t = Store.title(Store.watch(el.dataset.id)?.titleId);
    const blob = await storyBlob().catch(() => null);
    if (!blob || !t) { toast('Couldn’t make the image'); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = storyName(t);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
  async 'story-share'(el) {
    const t = Store.title(Store.watch(el.dataset.id)?.titleId);
    const blob = await storyBlob().catch(() => null);
    if (!blob || !t) { toast('Couldn’t make the image'); return; }
    const file = new File([blob], storyName(t), { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) { actions['story-save'](el); return; }
    try { await navigator.share({ files: [file] }); } catch (e) { if (e?.name !== 'AbortError') toast('Couldn’t share it; try Save image'); }
  },
  'tonight-open'() {
    // Every time it opens: unseen films, from the first.
    Object.assign(tonight, { pool: 'UNSEEN', kind: 'MOVIE', at: 0 });
    go('#/tonight');
  },
  'tonight-reset'() {
    Object.assign(tonight, { pool: 'UNSEEN', kind: 'MOVIE', time: 'ANY', at: 0 });
    tonight.genres.clear();
    render();
  },
  'stage-step'(el) { turn(Number(el.dataset.d)); },
  shuffle() { spin(); },
  mood(el) {
    const g = el.dataset.g;
    if (tonight.genres.has(g)) tonight.genres.delete(g); else tonight.genres.add(g);
    tonight.at = 0;
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  },
  'mood-clear'() {
    tonight.genres.clear();
    tonight.at = 0;
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  },
  'spot-hide'(el) {
    const k = el.dataset.k;
    spotHidden.add(k);
    saveSpotHidden();
    render();
    toast('Card hidden', { label: 'Undo', run: () => { spotHidden.delete(k); saveSpotHidden(); render(); } });
  },
  'flip-added'() {
    prefs.wlSort = prefs.wlSort === 'added-old' ? 'added' : 'added-old';
    savePrefs();
    const y = window.scrollY;
    render();
    enter(document.getElementById('list'));
    window.scrollTo(0, Math.min(y, document.querySelector('.tools')?.offsetTop ?? 0));
  },
  list(el) {
    Store.setWatchlist(el.dataset.id, true);
    toast('On your watchlist');
  },
  'add-list'(el) {
    const d = detailsCache.get(el.dataset.id);
    if (!d) return;
    Store.addTitle(d, { watchlist: true });
    toast('On your watchlist');
    location.replace(titleHref(d.id));
  },
  play(el) { play(el); },
  back(el) {
    // Leaving a log with changes asks first (LogScreen's "Discard this log?").
    if (form && route().name === 'log' && formChanged() && !el?.dataset.sure) { askDiscard(); return; }
    // Back within the site; opened straight on a page, Back leads to the Diary.
    if (navCount > 1) history.back();
    else go('#/diary');
  },
  'discard-yes'() {
    document.querySelector('.dialog-layer')?.remove();
    form = null;
    if (navCount > 1) history.back(); else go('#/diary');
  },
  'discard-no'() { document.querySelector('.dialog-layer')?.remove(); },

  // log
  precision(el) {
    form.precision = el.dataset.v;
    refreshBackfill();
    render();
  },
  season(el) {
    const s = Number(el.dataset.v);
    form.seasons = form.seasons.includes(s) ? form.seasons.filter((x) => x !== s) : [...form.seasons, s].sort((a, b) => a - b);
    el.classList.toggle('on');
  },
  'score-step'(el) {
    const a = el.dataset.axis;
    const v = form.scores[a] ?? 70;
    form.scores[a] = Math.max(10, Math.min(100, (form.scores[a] == null ? v : v + Number(el.dataset.d))));
    updateRate(a);
  },
  'score-clear'(el) {
    delete form.scores[el.dataset.axis];
    render();
  },
  async talk() { await startTalk(); },
  'talk-pause'() {
    if (!talking) return;
    if (talking.rec.paused) talking.rec.resume(); else talking.rec.pause();
    const b = document.querySelector('[data-act=talk-pause]');
    if (b) b.textContent = talking.rec.paused ? 'Resume' : 'Pause';
  },
  async 'talk-stop'() { await stopTalk(); },
  'memo-del'(el) {
    const file = el.dataset.file;
    const at = form.memos.findIndex((m) => m.file === file);
    if (at < 0) return;
    const [m] = form.memos.splice(at, 1);
    render();
    toast('Memo deleted', { label: 'Undo', run: () => { if (form && !form.memos.some((x) => x.file === file)) { form.memos.splice(at, 0, m); render(); } } });
  },
  'score-tap'(el, ev) {
    // Where you click along the bar: left is 1, right is 10, snapped to halves.
    const r = el.getBoundingClientRect();
    const x = ev.detail === 0 ? 0.65 : Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
    form.scores[el.dataset.axis] = 10 + Math.round((x * 90) / 5) * 5;
    render();
    document.querySelector(`[data-score="${CSS.escape(el.dataset.axis)}"]`)?.focus();
  },
  onetap(el) {
    const k = el.dataset.k;
    const v = el.dataset.v;
    form[k] = form[k] === v ? (k === 'energy' ? '' : null) : v;
    if (k === 'place') form.placeTouched = true;
    if (k === 'focus') form.focusTouched = true;
    if (k === 'company') form.companyTouched = true;
    el.parentElement.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.v === form[k];
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  },
  reveal(el) {
    form.revealed.add(el.dataset.k);
    render();
    document.querySelector(`[data-opt="${el.dataset.k}"]`)?.focus();
  },
  'del-ask'() { form.confirmDelete = true; render(); },
  'del-no'() { form.confirmDelete = false; render(); },
  'del-yes'() {
    const id = form.titleId;
    Store.deleteWatch(form.id);
    form = null;
    toast('Deleted');
    location.replace(titleHref(id));
  },
  save() { saveLog(); },
};

function updateRate(axis) {
  const box = document.querySelector(`.field[data-axis="${CSS.escape(axis)}"]`);
  const v = form.scores[axis];
  if (!box || !box.querySelector('input[type=range]') || v == null) return render();
  const num = box.querySelector('.num');
  num.textContent = scoreText(v);
  num.classList.remove('bump');
  void num.offsetWidth;
  num.classList.add('bump');
  const range = box.querySelector('input[type=range]');
  range.value = v;
  range.style.setProperty('--p', `${((v - 10) / 90) * 100}%`);
  range.setAttribute('aria-valuetext', scoreText(v));
  box.querySelector('[data-d="-1"]').disabled = v <= 10;
  box.querySelector('[data-d="1"]').disabled = v >= 100;
  box.querySelector('.ladder').textContent = nearest(axis, v, form.id);
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (menuOpen && !ev.target.closest('.menu') && !ev.target.closest('[data-act=menu]')) {
    menuOpen = false;
    render();
    if (!el) return;
  }
  if (!el) return;
  const f = actions[el.dataset.act];
  if (f) {
    if (el.tagName !== 'INPUT') ev.preventDefault(); // a checkbox must still tick
    f(el, ev);
  }
});

let typing = null;
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.id === 'q') {
    if (route().name === 'watchlist') state.wlQuery = el.value; else state.diaryQuery = el.value;
    renderList();
    return;
  }
  if (el.id === 'add-q') {
    clearTimeout(typing);
    typing = setTimeout(() => runSearch(el.value), 320);
    return;
  }
  if (!form) return;
  if (el.dataset.f) {
    const k = el.dataset.f;
    if (k === 'backfill') { form.backfill = el.checked; form.backfillTouched = true; return; }
    if (k === 'whole') return; // on change
    form[k] = el.value;
    if (k === 'date' || k === 'year') refreshBackfill();
    if (el.tagName === 'TEXTAREA') autosize(el);
    return;
  }
  if (el.dataset.score) {
    form.scores[el.dataset.score] = Number(el.value);
    updateRate(el.dataset.score);
  }
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (form && el.dataset.f === 'whole') { form.whole = el.checked; render(); }
});

function autosize(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
}

document.addEventListener('keydown', (ev) => {
  const typingInField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (ev.key === 'Escape' && menuOpen) { menuOpen = false; render(); return; }
  if (typingInField) {
    if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey) && form) { ev.preventDefault(); saveLog(); }
    return;
  }
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (ev.key === '/') {
    const q = document.getElementById('q');
    if (q) { ev.preventDefault(); q.focus(); }
  } else if (ev.key === 'n' && Drive.connected()) {
    ev.preventDefault();
    go('#/add');
  } else if (ev.key === 't' && Drive.connected() && route().name !== 'tonight') {
    ev.preventDefault();
    actions['tonight-open']();
  } else if (ev.key === 'd' && Drive.connected()) {
    go('#/diary');
  } else if (ev.key === 'w' && Drive.connected()) {
    go('#/watchlist');
  } else if (ev.key === '?' && Drive.connected()) {
    showKeys();
  }
});

let navCount = 1;
const scrollAt = new Map();
let shownHash = location.hash;
// Poster to page (Shared.kt): the poster you click grows into the title page's poster, and Back shrinks it home.
let flyFrom = null;
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[href^="#/t/"]');
  flyFrom = a && !a.closest('.peek-layer') ? a.querySelector('.poster, .thumb, .hc-poster') : null;
}, true);
function posterIn(sel) {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight ? el : null;
}
window.addEventListener('hashchange', () => {
  navCount++;
  menuOpen = false;
  scrollAt.set(shownHash, window.scrollY);
  const was = shownHash;
  shownHash = location.hash;
  const next = route();
  const fromTitle = /^#\/t\//.test(was) ? decodeURIComponent(was.slice(4).split('?')[0]) : null;
  let src = null;
  let find = null;
  if (next.name === 't' && flyFrom?.isConnected) { src = flyFrom; find = () => document.querySelector('.stage .poster'); }
  else if (fromTitle && ['diary', 'watchlist', ''].includes(next.name)) {
    src = posterIn('.stage .poster');
    const href = `#/t/${enc(fromTitle)}`;
    find = () => [...document.querySelectorAll(`a[href="${CSS.escape(href)}"]`)].map((a) => a.querySelector('.poster, .thumb')).find((p) => p && (() => { const r = p.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; })());
  }
  flyFrom = null;
  if (!src || !document.startViewTransition || !motionOK()) { render(); return; }
  src.style.viewTransitionName = 'poster';
  let dst = null;
  const vt = document.startViewTransition(() => {
    src.style.viewTransitionName = '';
    state.flying = true;
    render();
    state.flying = false;
    dst = find();
    if (dst) dst.style.viewTransitionName = 'poster';
  });
  vt.finished.finally(() => { if (dst) dst.style.viewTransitionName = ''; });
});
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('beforeunload', (ev) => {
  if (dirty || talking || (route().name === 'log' && formChanged())) { ev.preventDefault(); ev.returnValue = ''; }
});

let dirty = false;
Store.onChange(({ local }) => {
  if (local) {
    dirty = true;
    Drive.soon();
  }
  if (route().name === 'log') return; // never wipe a form being filled in
  const r = route();
  if ((r.name === 'diary' || r.name === 'watchlist' || r.name === '') && document.activeElement?.id === 'q') renderList();
  else render();
});
Drive.onState(async (s) => {
  if (!s.busy && !s.error && !s.needsToken) dirty = (await Drive.unsynced()) > 0;
  const bar = document.querySelector('.bar');
  if (!bar || route().name === 'log') {
    // Keep the log as it is; only refresh the sync text.
    const sync = document.querySelector('.sync');
    if (sync) {
      sync.className = `sync ${s.busy ? 'busy' : s.error ? 'err' : ''}`;
      sync.querySelector('.txt').textContent = s.busy ? 'Syncing…' : s.error || (s.needsToken ? 'Not syncing' : agoText(s.lastSync));
    }
    if (!bar) render();
    return;
  }
  const r = route();
  if ((r.name === 'diary' || r.name === 'watchlist') && document.activeElement?.id === 'q') {
    const sync = document.querySelector('.sync');
    if (sync) {
      sync.className = `sync ${s.busy ? 'busy' : s.error ? 'err' : ''}`;
      sync.querySelector('.txt').textContent = s.busy ? 'Syncing…' : s.error || (s.needsToken ? 'Not syncing' : agoText(s.lastSync));
    }
    return;
  }
  render();
});

// Keep up with the phone: sync when the tab comes back, and every few minutes while it's open.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Drive.connected() && Drive.hasToken() && Date.now() - Drive.state.lastSync > 60_000) Drive.sync().catch(() => {});
});
setInterval(() => {
  if (document.visibilityState === 'visible' && Drive.connected() && Drive.hasToken()) Drive.sync().catch(() => {});
}, 5 * 60_000);
setInterval(() => {
  const t = document.querySelector('.sync .txt');
  const s = Drive.state;
  if (t && !s.busy && !s.error && !s.needsToken) t.textContent = agoText(s.lastSync);
}, 30_000);

// ---------- start ----------

(async () => {
  await Store.load();
  render();
  if (Drive.connected()) {
    if (Drive.hasToken()) Drive.sync().catch(() => {});
    else { Drive.state.needsToken = true; render(); }
  }
})();
