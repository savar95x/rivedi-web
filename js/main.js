import * as Store from './store.js';
import * as Drive from './drive.js';
import * as Wiki from './wiki.js';
import { CLIENT_ID } from './config.js';
import {
  scoreText, years, part, progress, argb, axisLabel, today, ymd, dayToIso, isoToDay, epochDay, looksBackfilled, HEADLINE,
} from './model.js';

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
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="m8 2 4 4 4-4" stroke-linecap="round"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 3H8v2l1 1v5l-3 3v2h5v5l1 1 1-1v-5h5v-2l-3-3V6l1-1z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v3h3M4 13a8 8 0 0 0 14.6 4.5M20 20v-3h-3"/></svg>',
};

const prefs = (() => {
  const d = { diarySort: 'date', diaryView: 'list', wlKind: 'MOVIE', wlSort: 'recent', wlView: 'list' };
  try { return { ...d, ...JSON.parse(localStorage.getItem('rivedi.ui') || '{}') }; } catch { return d; }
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
        <span class="sync ${syncCls}" title="${esc(syncTxt)}"><span class="dot"></span><span class="txt">${esc(syncTxt.length > 44 ? `${syncTxt.slice(0, 42)}…` : syncTxt)}</span></span>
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
  ${s.needsToken ? `<div class="banner"><div><p>Google ends a sign-in after an hour. Reconnect to keep syncing; edits wait here meanwhile.</p><button class="btn primary small" data-act="reconnect">Reconnect</button></div></div>` : ''}
  <main>${content}</main>`;
}

// ---------- Diary ----------

function bandOf(t) {
  if (t == null) return 'Not rated';
  if (t >= 85) return '8.5 and up';
  if (t >= 75) return '7.5 – 8.4';
  if (t >= 65) return '6.5 – 7.4';
  return 'Below 6.5';
}
const BAND_ORDER = ['8.5 and up', '7.5 – 8.4', '6.5 – 7.4', 'Below 6.5', 'Not rated'];

function diaryGroups(list, sort, byYear) {
  const groups = [];
  const at = new Map();
  const add = (k, w) => {
    if (!at.has(k)) { at.set(k, []); groups.push([k, at.get(k)]); }
    at.get(k).push(w);
  };
  if (sort === 'rating') {
    const sorted = [...list].sort((a, b) => (Store.headline(b) ?? -1) - (Store.headline(a) ?? -1) || b.day - a.day || b.createdAt - a.createdAt);
    for (const b of BAND_ORDER) for (const w of sorted) if (bandOf(Store.headline(w)) === b) add(b, w);
    return groups;
  }
  for (const w of list) {
    if (w.precision === 'UNKNOWN') add('Earlier', w);
    else if (w.precision === 'YEAR') add(`Sometime in ${ymd(w.day).y}`, w);
    else {
      const { y, m } = ymd(w.day);
      add(byYear ? String(y) : `${MONTHS_LONG[m - 1]} ${y}`, w);
    }
  }
  // "Earlier" (no date) always last.
  const i = groups.findIndex((g) => g[0] === 'Earlier');
  if (i >= 0) groups.push(groups.splice(i, 1)[0]);
  return groups;
}

function diaryList(q) {
  const list = Store.diary().filter((w) => matches(Store.title(w.titleId), q));
  if (!list.length) {
    return q ? `<div class="empty">Nothing in your diary matches “${esc(q)}”.</div>`
      : `<div class="empty"><div class="serif">Nothing logged yet</div>Log what you watch here or on your phone, and it shows up in both.</div>`;
  }
  const byRating = prefs.diarySort === 'rating';
  const groups = diaryGroups(list, prefs.diarySort, prefs.diaryView === 'posters');
  if (prefs.diaryView === 'posters') {
    const tile = (w) => {
      const t = Store.title(w.titleId);
      const { d, m, y } = ymd(w.day);
      const date = w.precision !== 'DAY' ? (byRating ? whenText(w) : '') : byRating ? `${d} ${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]}`;
      return `<a class="tile" href="${titleHref(t.id)}">${posterBox(t)}<div class="cap"><div class="name">${nameWithPart(t, w)}</div><div class="sub"><span>${esc(date)}</span>${pill(Store.headline(w))}</div></div></a>`;
    };
    // By rating the wall is one grid, best first; by date it's grouped by year.
    if (byRating) return `<div class="grid">${groups.flatMap(([, ws]) => ws).map(tile).join('')}</div>`;
    return groups.map(([k, ws]) => `<div class="heading">${esc(k)}</div><div class="grid">${ws.map(tile).join('')}</div>`).join('');
  }
  return groups.map(([k, ws]) => `<div class="heading">${esc(k)}</div><div class="group">${ws.map((w) => {
    const t = Store.title(w.titleId);
    const sub = w.precision === 'DAY' && !byRating ? `${weekday(w.day)} ${ymd(w.day).d}` : whenText(w);
    return `<a class="row" href="${titleHref(t.id)}">${thumb(t)}<div class="body"><div class="name">${nameWithPart(t, w)}${tvMark(t)}</div><div class="meta">${esc(sub)}</div></div><div class="slot">${pill(Store.headline(w))}</div></a>`;
  }).join('')}</div>`).join('');
}

function diaryPage() {
  const q = state.diaryQuery;
  const y = new Date().getFullYear();
  let films = 0;
  let shows = 0;
  const showSet = new Set();
  for (const w of Store.diary()) {
    if (w.precision === 'UNKNOWN' || ymd(w.day).y !== y) continue;
    const t = Store.title(w.titleId);
    if (t.kind === 'TV') showSet.add(t.id); else films++;
  }
  shows = showSet.size;
  const yearLine = films || shows
    ? `<p class="subline">${[films && plural(films, 'film', 'films'), shows && plural(shows, 'show', 'shows')].filter(Boolean).map((s) => `<b>${s}</b>`).join(' · ')} in ${y}</p>`
    : '<p class="subline">&nbsp;</p>';
  return `<div class="narrow ${prefs.diaryView === 'posters' ? 'wide' : ''}">
    <h1 class="page-title">Diary</h1>${yearLine}
    <div class="tools">
      <label class="search">${I.search}<input id="q" type="search" placeholder="Search ${plural(Store.diary().length, 'title', 'titles')}" value="${esc(q)}" autocomplete="off"><kbd>/</kbd></label>
      <div class="seg" data-seg="diarySort">${[['date', 'Date'], ['rating', 'Rating']].map(([v, l]) => `<button class="${prefs.diarySort === v ? 'on' : ''}" data-act="pref" data-k="diarySort" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="seg" data-seg="diaryView">${[['list', 'List'], ['posters', 'Posters']].map(([v, l]) => `<button class="${prefs.diaryView === v ? 'on' : ''}" data-act="pref" data-k="diaryView" data-v="${v}">${l}</button>`).join('')}</div>
    </div>
    <div id="list">${diaryList(q)}</div>
  </div>`;
}

// ---------- Watchlist ----------

function wlList(q) {
  const kind = prefs.wlKind;
  const all = Store.watchlist().filter((t) => t.kind === kind && matches(t, q));
  const pinned = all.filter((t) => t.pinnedAt != null).sort((a, b) => b.pinnedAt - a.pinnedAt);
  const rest = all.filter((t) => t.pinnedAt == null).sort((a, b) => (prefs.wlSort === 'oldest' ? a.watchlistAt - b.watchlistAt : b.watchlistAt - a.watchlistAt));
  const shelf = kind === 'TV' ? Store.shelf().filter((w) => matches(Store.title(w.titleId), q)) : [];
  const posters = prefs.wlView === 'posters';
  const out = [];

  if (shelf.length) {
    out.push('<div class="heading">Watching</div>');
    if (posters) {
      out.push(`<div class="grid">${shelf.map((w) => {
        const t = Store.title(w.titleId);
        const p = progress(w);
        return `<a class="tile" href="${titleHref(t.id)}">${posterBox(t, `<span class="badge">S${p.season}${p.episode != null ? ` · E${p.episode}` : ''}</span>`)}<div class="cap"><div class="name">${esc(t.name)}</div><div class="sub"><span>${sinceText(w.updatedAt)}</span></div></div></a>`;
      }).join('')}</div>`);
    } else {
      out.push(`<div class="group">${shelf.map((w) => {
        const t = Store.title(w.titleId);
        const p = progress(w);
        return `<a class="row" href="${titleHref(t.id)}">${thumb(t)}<div class="body"><div class="name">${esc(t.name)}</div><div class="meta">S${p.season}${p.episode != null ? ` · E${p.episode}` : ''}</div></div><div class="end">${sinceText(w.updatedAt)}</div></a>`;
      }).join('')}</div>`);
    }
  }

  const section = (label, list) => {
    if (!list.length) return;
    if (label) out.push(`<div class="heading">${esc(label)}</div>`);
    if (posters) {
      out.push(`<div class="grid">${list.map((t) => `<a class="tile" href="${titleHref(t.id)}">${posterBox(t, t.pinnedAt != null ? `<span class="pinned">${I.pin}</span>` : '')}<div class="cap"><div class="name">${esc(t.name)}</div><div class="sub"><span>${esc(years(t))}</span></div></div></a>`).join('')}</div>`);
    } else {
      out.push(`<div class="group">${list.map((t) => {
        const meta = [years(t), t.credit].filter(Boolean).join(' · ');
        return `<a class="row" href="${titleHref(t.id)}">${thumb(t)}<div class="body"><div class="name">${esc(t.name)}</div><div class="meta">${esc(meta)}</div></div><div class="end">${t.pinnedAt != null ? `<span class="pin" title="Pinned">${I.pin}</span>` : ''}</div></a>`;
      }).join('')}</div>`);
    }
  };
  section(pinned.length ? 'Pinned' : '', pinned);
  section(pinned.length || shelf.length ? 'To watch' : '', rest);

  if (!out.length) {
    return q ? `<div class="empty">Nothing on your watchlist matches “${esc(q)}”.</div>`
      : `<div class="empty"><div class="serif">${kind === 'TV' ? 'No shows waiting' : 'No films waiting'}</div>Add what you hear about with <b>Add</b>, here or on your phone.</div>`;
  }
  return out.join('');
}

function watchlistPage() {
  const all = Store.watchlist();
  const nFilms = all.filter((t) => t.kind === 'MOVIE').length;
  const nShows = all.filter((t) => t.kind === 'TV').length + Store.shelf().length;
  const count = prefs.wlKind === 'TV' ? nShows : nFilms;
  return `<div class="narrow ${prefs.wlView === 'posters' ? 'wide' : ''}">
    <div class="title-row"><div><h1 class="page-title">Watchlist</h1><p class="subline">${plural(all.length + Store.shelf().length, 'title', 'titles')} waiting</p></div>
      <div class="seg" data-seg="wlKind">${[['MOVIE', 'Films', nFilms], ['TV', 'Shows', nShows]].map(([v, l, n]) => `<button class="${prefs.wlKind === v ? 'on' : ''}" data-act="pref" data-k="wlKind" data-v="${v}">${l}<span class="n">${n}</span></button>`).join('')}</div></div>
    <div class="tools">
      <label class="search">${I.search}<input id="q" type="search" placeholder="Search ${plural(count, 'title', 'titles')}" value="${esc(state.wlQuery)}" autocomplete="off"><kbd>/</kbd></label>
      <div class="seg" data-seg="wlSort">${[['recent', 'Newest'], ['oldest', 'Oldest']].map(([v, l]) => `<button class="${prefs.wlSort === v ? 'on' : ''}" data-act="pref" data-k="wlSort" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="seg" data-seg="wlView">${[['list', 'List'], ['posters', 'Posters']].map(([v, l]) => `<button class="${prefs.wlView === v ? 'on' : ''}" data-act="pref" data-k="wlView" data-v="${v}">${l}</button>`).join('')}</div>
    </div>
    <div id="list">${wlList(state.wlQuery)}</div>
  </div>`;
}

// ---------- title page ----------

function heroBlock(t, back = true) {
  const glow = t.glow && t.glow.length ? `background-color:${argb(t.glow[0], 0.9)};` : '';
  const facts = [years(t), t.kind === 'TV' ? (t.seasons ? plural(t.seasons, 'season', 'seasons') : 'Show') : '', runtime(t.runtime), t.credit].filter(Boolean);
  const critics = (t.scores || []).filter((s) => s.value).map((s) => `<span class="chip">${esc(s.source)}<b>${esc(s.value)}${s.source === 'Metacritic' ? '' : ''}</b></span>`);
  const genres = (t.genres || []).map((g) => `<span class="chip">${esc(g)}</span>`);
  return `${back ? `<a class="back" href="#/diary" data-act="back">${I.back}Back</a>` : ''}
  <section class="hero">
    <div class="bg"><div class="back-art" style="${glow}${t.poster ? `background-image:url('${cssUrl(t.poster)}')` : ''}"></div></div>
    <div class="hero-in">
      ${posterBox(t)}
      <div>
        <h1>${esc(t.name)}</h1>
        <div class="facts">${facts.map((f) => `<span>${esc(f)}</span>`).join('')}</div>
        ${genres.length || critics.length ? `<div class="chips">${genres.join('')}${critics.join('')}${t.trailer ? `<a class="chip" href="https://www.youtube.com/watch?v=${esc(enc(t.trailer))}" target="_blank" rel="noopener">Trailer ↗</a>` : ''}</div>` : (t.trailer ? `<div class="chips"><a class="chip" href="https://www.youtube.com/watch?v=${esc(enc(t.trailer))}" target="_blank" rel="noopener">Trailer ↗</a></div>` : '')}
        <div class="actions" id="actions"></div>
      </div>
    </div>
  </section>`;
}

function memoHtml(m, key) {
  const secs = Math.round(m.durationMs / 1000);
  const len = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const d = new Date(m.createdAt);
  return `<div class="memo" data-memo="${esc(m.file)}" id="memo-${key}">
    <button class="play" data-act="play" data-file="${esc(m.file)}" aria-label="Play">${I.play}</button>
    <div class="info">Voice memo · ${len}${m.createdAt ? ` · ${d.getDate()} ${MONTHS[d.getMonth()]}` : ''}
      <progress max="1" value="0"></progress>
      ${m.transcript ? `<div class="t">${esc(m.transcript)}</div>` : ''}
    </div><audio preload="none"></audio></div>`;
}

function watchCard(t, w) {
  const tags = [part(w, t), w.episodes && w.watching ? w.episodes : '', w.watching ? (w.stoppedAt != null ? 'Stopped' : 'Watching') : '', w.backfill ? 'From memory' : ''].filter(Boolean);
  const others = Object.entries(w.scores).filter(([k]) => k !== HEADLINE);
  const lines = t.lines.filter((l) => l.watchId === w.id);
  const p = w.watching ? progress(w) : null;
  return `<div class="card">
    <div class="watch-head">
      <div><div class="when">${esc(whenText(w, true))}</div>${tags.length || p ? `<div class="tags">${esc([...(p ? [`S${p.season}${p.episode != null ? ` · E${p.episode}` : ''}`] : []), ...tags].join(' · '))}</div>` : ''}</div>
      <div class="end">${pill(w.scores[HEADLINE], 'big')}${w.watching ? '' : `<a class="btn tonal small" href="#/log/edit/${enc(w.id)}">Edit</a>`}</div>
    </div>
    ${others.length ? `<div class="scores">${others.map(([k, v]) => `<span>${esc(axisLabel(k))}<b>${scoreText(v)}</b></span>`).join('')}</div>` : ''}
    ${w.memos.length ? `<div class="part">${w.memos.map((m, i) => memoHtml(m, `${w.id}-${i}`)).join('')}</div>` : ''}
    ${w.thoughts ? `<div class="part"><div class="label">Thoughts</div><p class="words">${esc(w.thoughts)}</p></div>` : ''}
    ${w.mood ? `<div class="part"><div class="label">State of mind</div><p>${esc(w.mood)}</p></div>` : ''}
    ${w.why ? `<div class="part"><div class="label">Why this score</div><p>${esc(w.why)}</p></div>` : ''}
    ${lines.length ? `<div class="part"><div class="label">Lines</div>${lines.map((l) => `<p class="quote">“${esc(l.text)}”</p>${l.who ? `<div class="who">— ${esc(l.who)}</div>` : ''}`).join('<div style="height:10px"></div>')}</div>` : ''}
    ${w.line ? `<div class="part"><div class="label">On your story</div><p>${esc(w.line)}</p></div>` : ''}
  </div>`;
}

function titlePage(id) {
  const t = Store.title(id);
  if (!t) return `<div class="empty"><div class="serif">Not in your journal</div>It may have been removed on another device. <a href="#/diary" style="color:var(--accent-text)">Back to the Diary</a></div>`;
  const ws = Store.watchesOf(t.id);
  const loose = t.lines.filter((l) => !l.watchId || !ws.some((w) => w.id === l.watchId));
  const onList = t.watchlistAt != null;
  const html = `${heroBlock(t)}
    <div class="narrow">
      ${ws.length ? `<div class="section"><div class="group-title">${ws.length === 1 ? 'Your watch' : `Your ${ws.length} watches`}</div><div class="group">${ws.map((w) => watchCard(t, w)).join('')}</div></div>` : ''}
      ${loose.length ? `<div class="section"><div class="group-title">Lines</div><div class="group">${loose.map((l) => `<div class="card"><p class="quote">“${esc(l.text)}”</p>${l.who ? `<div class="who">— ${esc(l.who)}</div>` : ''}</div>`).join('')}</div></div>` : ''}
      ${!ws.length && !loose.length ? `<p class="quiet" style="padding:24px var(--inset)">${onList ? `On your watchlist since ${(() => { const d = new Date(t.watchlistAt); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; })()}.` : 'Not watched yet.'}</p>` : ''}
    </div>`;
  const actions = `<a class="btn primary" href="#/log/new/${enc(t.id)}">${ws.length ? 'Log again' : 'Log it'}</a>
    ${onList ? `<button class="btn tonal" data-act="pin" data-id="${esc(t.id)}">${t.pinnedAt != null ? 'Unpin' : 'Pin to top'}</button>
      <button class="btn text" data-act="unlist" data-id="${esc(t.id)}">Remove from watchlist</button>`
    : `<button class="btn tonal" data-act="list" data-id="${esc(t.id)}">Add to watchlist</button>`}`;
  return html.replace('<div class="actions" id="actions"></div>', `<div class="actions" id="actions">${actions}</div>`);
}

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
  return heroBlock({ ...d, lines: [] }).replace('<div class="actions" id="actions"></div>', `<div class="actions" id="actions">
    <a class="btn primary" href="#/log/new/${enc(id)}">Log it</a>
    <button class="btn tonal" data-act="add-list" data-id="${esc(id)}">Add to watchlist</button></div>`);
}

// ---------- the log ----------

let form = null;

function newForm(titleId, w) {
  const t = Store.title(titleId) || detailsCache.get(titleId);
  const lines = (Store.title(titleId)?.lines || []).filter((l) => w && l.watchId === w.id).map((l) => ({ id: l.id, text: l.text, who: l.who }));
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
    line: w?.line || '',
    lines,
    memos: w?.memos || [],
    confirmDelete: false,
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

function rateField(axis, f) {
  const v = f.scores[axis];
  const set = v != null;
  return `<div class="field" data-axis="${esc(axis)}">
    <span class="lab">${esc(axisLabel(axis))}</span>
    <div class="rate">
      <button class="round" data-act="score-step" data-axis="${esc(axis)}" data-d="-1" aria-label="Lower">−</button>
      <input type="range" min="10" max="100" step="1" value="${set ? v : 70}" class="${set ? '' : 'unset'}" data-score="${esc(axis)}" aria-label="${esc(axisLabel(axis))}">
      <button class="round" data-act="score-step" data-axis="${esc(axis)}" data-d="1" aria-label="Higher">+</button>
      <span class="num ${set ? '' : 'unset'}">${set ? scoreText(v) : 'Not rated'}</span>
      ${set ? `<button class="btn text small" data-act="score-clear" data-axis="${esc(axis)}">Clear</button>` : ''}
    </div>
    <div class="ladder">${set ? esc(nearest(axis, v, f.id)) : 'Drag to rate · − and + move a tenth'}</div>
  </div>`;
}

function logPage() {
  const f = form;
  const t = Store.title(f.titleId) || detailsCache.get(f.titleId);
  if (!t) return '<div class="empty">This title isn’t in your journal.</div>';
  const maxSeason = Math.max(t.seasons || 0, ...f.seasons, f.kind === 'TV' && !t.seasons ? 5 : 0);
  const axes = [HEADLINE, ...Object.keys(f.scores).filter((k) => k !== HEADLINE)];
  return `<div class="narrow">
    <a class="back" href="#/diary" data-act="back">${I.back}Cancel</a>
    <h1 class="page-title">${f.id ? 'Edit' : 'Log'}</h1>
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
      ${axes.map((a) => rateField(a, f)).join('')}
    </div>

    ${f.memos.length ? `<div class="group-title">Voice memos</div><div class="fields"><div class="field">${f.memos.map((m, i) => memoHtml(m, `log-${i}`)).join('')}<div class="hint">Record and remove memos on your phone.</div></div></div>` : ''}

    <div class="group-title">If you like</div>
    <div class="fields">
      <div class="field"><label for="f-thoughts">Thoughts</label><textarea id="f-thoughts" data-f="thoughts" rows="4" placeholder="What stayed with you">${esc(f.thoughts)}</textarea></div>
      <div class="field"><label for="f-mood">State of mind</label><input id="f-mood" type="text" data-f="mood" value="${esc(f.mood)}" placeholder="How you were, going in"></div>
      <div class="field"><span class="lab">Lines you kept</span>
        ${f.lines.map((l, i) => `<div class="line-edit"><textarea data-line="${i}" data-k="text" rows="1" placeholder="The line">${esc(l.text)}</textarea><input class="who" type="text" data-line="${i}" data-k="who" value="${esc(l.who)}" placeholder="Who says it"><button class="icon-btn" data-act="line-del" data-i="${i}" aria-label="Remove line">${I.x}</button></div>`).join('')}
        <button class="btn tonal small" data-act="line-add">${I.plus}Add a line</button>
      </div>
      <div class="field"><label for="f-why">Why this score</label><textarea id="f-why" class="plain" data-f="why" rows="2">${esc(f.why)}</textarea></div>
      <div class="field"><label for="f-line">A line for your story</label><input id="f-line" type="text" data-f="line" value="${esc(f.line)}" placeholder="Optional"><div class="hint">The only words that ever appear on the story card.</div></div>
    </div>

    <div class="savebar">
      ${f.confirmDelete ? `<div class="confirm grow"><span class="grow">Delete this watch${f.memos.length ? ' and its voice memos' : ''}?</span><button class="btn text small" data-act="del-no">Keep</button><button class="btn primary small" data-act="del-yes">Delete</button></div>`
    : `${f.id ? '<button class="btn danger" data-act="del-ask">Delete</button>' : ''}<span class="grow"></span><a class="btn text" href="#/diary" data-act="back">Cancel</a><button class="btn primary" data-act="save">${f.id ? 'Save' : 'Log it'}</button>`}
    </div>
  </div>`;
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
    line: f.line.trim(),
    backfill: f.backfill,
  };
  if (!f.id) edit.episodes = '';
  Store.saveWatch(edit, f.lines);
  const id = f.titleId;
  form = null;
  toast(f.id ? 'Saved' : 'Logged');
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
    case 'add': content = addPage(); title = 'Add · Rivedi'; break;
    case 'new': content = newPage(r.a); break;
    case 'log': {
      if (r.a === 'new') {
        if (!form || form.titleId !== r.b || form.id) form = newForm(r.b, null);
      } else if (r.a === 'edit') {
        const w = Store.watch(r.b);
        if (!w) { content = '<div class="empty">This watch isn’t in your journal any more.</div>'; break; }
        if (!form || form.id !== w.id) form = newForm(w.titleId, w);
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
  if (entering) window.scrollTo(0, 0); else window.scrollTo(0, y);
  state.lastRoute = key;
  slideSegs();
  if (entering || state.animateNext) enter(document.querySelector('main'));
  state.animateNext = false;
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
document.fonts?.ready.then(() => { segAt.clear(); slideSegs(); });

/** Only the list under a search box, so typing keeps focus. */
function renderList() {
  const r = route();
  const box = document.getElementById('list');
  if (!box) return;
  box.innerHTML = r.name === 'watchlist' ? wlList(state.wlQuery) : diaryList(state.diaryQuery);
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
      audio.src = await Drive.memoUrl(btn.dataset.file);
      const bar = wrap.querySelector('progress');
      audio.ontimeupdate = () => { if (audio.duration) bar.value = audio.currentTime / audio.duration; };
      audio.onplay = () => { btn.innerHTML = I.pause; };
      audio.onpause = () => { btn.innerHTML = I.play; };
      audio.onended = () => { btn.innerHTML = I.play; bar.value = 0; };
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
    Store.setPinned(t.id, t.pinnedAt == null);
  },
  unlist(el) {
    const id = el.dataset.id;
    const t = Store.title(id);
    const pinned = t.pinnedAt != null;
    Store.setWatchlist(id, false);
    toast('Removed from your watchlist', { label: 'Undo', run: () => { Store.setWatchlist(id, true); if (pinned) Store.setPinned(id, true); } });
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
  back() {
    // Back within the site; opened straight on a page, Back leads to the Diary.
    if (navCount > 1) history.back();
    else go('#/diary');
  },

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
  'line-add'() {
    form.lines.push({ id: crypto.randomUUID(), text: '', who: '' });
    render();
    const all = document.querySelectorAll('[data-line][data-k=text]');
    all[all.length - 1]?.focus();
  },
  'line-del'(el) {
    form.lines.splice(Number(el.dataset.i), 1);
    render();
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
  if (!box) return render();
  const had = box.querySelector('.num.unset');
  if (had) return render(); // first rating: the row gains its Clear button
  const v = form.scores[axis];
  const num = box.querySelector('.num');
  num.textContent = scoreText(v);
  num.classList.remove('bump');
  void num.offsetWidth;
  num.classList.add('bump');
  box.querySelector('input[type=range]').value = v;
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
  if (el.dataset.line != null) {
    form.lines[Number(el.dataset.line)][el.dataset.k] = el.value;
    if (el.tagName === 'TEXTAREA') autosize(el);
    return;
  }
  if (el.dataset.score) {
    const a = el.dataset.score;
    const wasUnset = form.scores[a] == null;
    form.scores[a] = Number(el.value);
    if (wasUnset) { render(); document.querySelector(`[data-score="${CSS.escape(a)}"]`)?.focus(); } else updateRate(a);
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
  }
});

let navCount = 1;
window.addEventListener('hashchange', () => { navCount++; menuOpen = false; render(); });
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('beforeunload', (ev) => {
  if (dirty) { ev.preventDefault(); ev.returnValue = ''; }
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
