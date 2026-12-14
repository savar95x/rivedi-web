// The Instagram story card (Story.kt): 1080×1920, three looks, drawn on a canvas so it's the same everywhere.
// Poster: the film on its blurred self. Ticket: a cream stub. Placard: a print on a gallery wall. Everything sits
// between Instagram's top bar (~200 px) and its reply bar (~260 px). Your review is never on it, only your story line.

export const W = 1080;
export const H = 1920;
const CREAM = '#EEE7DC';
const PAPER = '#F6F1E9';
const CORAL = '#E2957A';
const CORAL_DEEP = '#C8664A';
const INK = '#0F0F11';
const SANS = '"DM Sans", system-ui, sans-serif';
const SERIF = 'Newsreader, Georgia, serif';

export const TEMPLATES = [['POSTER', 'Poster'], ['TICKET', 'Ticket'], ['PLACARD', 'Placard']];

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** A small seeded random, so a card's grain and barcode are the same each time for the same watch. */
function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return h;
}

/** Loads fonts the card uses, so the first draw isn't in a fallback face. */
export async function fonts() {
  if (!document.fonts?.load) return;
  await Promise.all([
    `400 40px ${SANS}`, `500 40px ${SANS}`, `600 40px ${SANS}`, `400 40px ${SERIF}`, `italic 400 40px ${SERIF}`,
  ].map((f) => document.fonts.load(f).catch(() => {})));
}

/**
 * The poster, if the server allows drawing it into a canvas that can still be saved (CORS). Without that the card
 * is drawn with the title on a dark card instead, which still saves.
 */
export function loadPoster(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// ---------- text ----------

function font(weight, size, family = SANS, style = '') {
  return `${style ? `${style} ` : ''}${weight} ${size}px ${family}`;
}

/** Wraps [s] to [width], at most [maxLines] (the last ends in "…"). */
function wrap(c, s, width, maxLines) {
  const words = String(s).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const next = cur ? `${cur} ${words[i]}` : words[i];
    if (c.measureText(next).width <= width || !cur) {
      cur = next;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines) { cur = ''; lines[maxLines - 1] = ellipsize(c, `${lines[maxLines - 1]} ${words.slice(i).join(' ')}`, width); break; }
    }
  }
  if (cur) lines.push(cur);
  return lines.map((l) => (c.measureText(l).width > width ? ellipsize(c, l, width) : l));
}
function ellipsize(c, s, width) {
  if (c.measureText(s).width <= width) return s;
  let t = s;
  while (t.length > 1 && c.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Draws wrapped text with its top at [top]; returns its height. [align]: left, center or right of the box. */
function text(c, s, f, size, color, x, top, width, maxLines, align = 'left') {
  c.font = f;
  c.fillStyle = color;
  c.textBaseline = 'alphabetic';
  const lines = wrap(c, s, width, maxLines);
  const lh = size * 1.3;
  c.textAlign = align;
  const ax = align === 'center' ? x + width / 2 : align === 'right' ? x + width : x;
  lines.forEach((l, i) => c.fillText(l, ax, top + size * 1.02 + i * lh));
  c.textAlign = 'left';
  return lines.length * lh;
}

function line(c, s, f, color, x, y, align = 'left', spacing = 0) {
  c.font = f;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  if ('letterSpacing' in c) c.letterSpacing = `${spacing}px`;
  c.fillText(s, x, y);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  c.textAlign = 'left';
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
}

// ---------- shared ----------

/** The poster blurred to fill the card, darkened top to bottom. */
function backdrop(c, img, shade) {
  c.fillStyle = INK;
  c.fillRect(0, 0, W, H);
  if (!img) return;
  c.save();
  c.filter = 'blur(40px)';
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * 1.15;
  const w = img.naturalWidth * s;
  const h = img.naturalHeight * s;
  c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  c.restore();
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade[0]);
  g.addColorStop(0.45, shade[1]);
  g.addColorStop(1, shade[2]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

/** The poster cropped to the box ([crop] = where the crop centres vertically), or the title on a dark card. */
function drawPoster(c, img, x, y, w, h, r, name, { crop = 0.5, shadow = true } = {}) {
  if (shadow) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,.6)';
    c.shadowBlur = 48;
    c.shadowOffsetY = 18;
    c.fillStyle = INK;
    roundRect(c, x, y, w, h, r);
    c.fill();
    c.restore();
  }
  c.save();
  roundRect(c, x, y, w, h, r);
  c.clip();
  if (img) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * s;
    const ih = img.naturalHeight * s;
    c.drawImage(img, x + (w - iw) / 2, y + (h - ih) * crop, iw, ih);
  } else {
    c.fillStyle = '#26262A';
    c.fillRect(x, y, w, h);
    c.font = font(600, 64);
    const lines = wrap(c, name, w - 96, 4);
    const th = lines.length * 64 * 1.3;
    text(c, name, font(600, 64), 64, CREAM, x + 48, y + h / 2 - th / 2, w - 96, 4, 'center');
  }
  c.restore();
}

/** Fine paper grain, the same for the same film. */
function grain(c, x, y, w, h, seed, alpha) {
  const rnd = random(seed);
  const n = Math.floor((w * h) / 90);
  const dark = `rgba(60, 40, 20, ${alpha / 255})`;
  const light = `rgba(255, 255, 255, ${alpha / 255})`;
  c.fillStyle = dark;
  for (let i = 0; i < n; i += 2) c.fillRect(x + rnd() * w, y + rnd() * h, 2, 2);
  c.fillStyle = light;
  for (let i = 1; i < n; i += 2) c.fillRect(x + rnd() * w, y + rnd() * h, 2, 2);
}

/** "At the cinema with a group", "At home, alone", "On the go", "With someone" (Story.howLine). */
export function howLine(place, company) {
  const where = { cinema: 'At the cinema', home_theatre: 'In the home theatre', tv_laptop: 'At home', phone: 'On my phone' }[place] || null;
  const withs = { alone: 'alone', someone: 'with someone', group: 'with a group' }[company] || null;
  if (where && withs) return company === 'alone' ? `${where}, alone` : `${where} ${withs}`;
  if (where) return where;
  if (withs) return withs.charAt(0).toUpperCase() + withs.slice(1);
  return '';
}

// ---------- the three looks ----------

function poster(c, x, img) {
  backdrop(c, img, ['rgba(15,15,17,.65)', 'rgba(15,15,17,.8)', 'rgba(15,15,17,.95)']);
  const pw = 520;
  const ph = 780;
  const px = (W - pw) / 2;
  drawPoster(c, img, px, 270, pw, ph, 30, x.name);

  const label = x.status + (x.scope ? ` · ${x.scope.toUpperCase()}` : '');
  let y = 270 + ph + 96;
  line(c, label, font(700, 30), CORAL, W / 2, y, 'center', 9);
  y += 36;
  const ts = x.name.length > 22 ? 66 : 82;
  y += text(c, x.name, font(600, ts), ts, CREAM, 90, y, W - 180, 2, 'center');
  const meta = [x.year, x.credit].filter(Boolean).join('  ·  ');
  if (meta) {
    y += 14;
    y += text(c, meta, font(400, 36), 36, rgba(CREAM, 0.7), 90, y, W - 180, 1, 'center');
  }
  if (x.score) {
    y += 40;
    c.font = font(500, 32);
    const tw = c.measureText(x.score).width;
    c.strokeStyle = CORAL;
    c.lineWidth = 3;
    roundRect(c, W / 2 - tw / 2 - 30, y, tw + 60, 62, 31);
    c.stroke();
    line(c, x.score, font(500, 32), CORAL, W / 2, y + 42, 'center');
    y += 62;
  }

  // Footer, above Instagram's reply bar: number and date, how you watched above it.
  const footer = [x.number > 0 ? `${x.kind} #${x.number} of ${x.dateYear}` : '', x.date].filter(Boolean).join('   ·   ');
  let fy = H - 250;
  if (footer) line(c, footer, font(500, 34), CREAM, W / 2, fy, 'center'); else fy += 40;
  if (x.how) {
    fy -= 58;
    c.font = font(400, 30);
    line(c, ellipsize(c, x.how, W - 160), font(400, 30), rgba(CREAM, 0.6), W / 2, fy, 'center');
  }
  const ruleY = fy - 76;
  c.fillStyle = CORAL;
  roundRect(c, W / 2 - 28, ruleY, 56, 5, 3);
  c.fill();

  if (x.line) {
    const room = ruleY - 44 - (y + 50);
    if (room > 56) text(c, `“${x.line}”`, font(400, 44, SERIF, 'italic'), 44, rgba(CREAM, 0.92), 110, y + 50, W - 220, Math.max(1, Math.min(4, Math.floor(room / 58))), 'center');
  }
}

const TW = 860;
const TPAD = 44;

function ticket(c, x, img) {
  backdrop(c, img, ['rgba(15,15,17,.7)', 'rgba(15,15,17,.85)', 'rgba(15,15,17,.95)']);
  // The ticket on its own canvas (so the notches can be punched out), with a shorter picture if it runs long.
  const maxH = 1440;
  let art = 540;
  let stub;
  for (;;) {
    stub = drawTicket(x, img, art);
    if (stub.h <= maxH || art <= 340) break;
    art -= 40;
  }
  const top = 200 + Math.max(0, maxH - stub.h) / 2;
  const left = (W - TW) / 2;
  c.save();
  c.translate(W / 2, top + stub.h / 2);
  c.rotate((-2.2 * Math.PI) / 180);
  c.translate(-W / 2, -(top + stub.h / 2));
  c.shadowColor = 'rgba(0,0,0,.7)';
  c.shadowBlur = 72;
  c.shadowOffsetY = 22;
  c.drawImage(stub.canvas, 0, 0, TW, stub.h, left, top, TW, stub.h);
  c.restore();
}

function drawTicket(x, img, artH) {
  const cv = document.createElement('canvas');
  cv.width = TW;
  cv.height = 1700;
  const c = cv.getContext('2d');
  const inner = TW - 2 * TPAD;
  const soft = rgba(INK, 0.5);

  c.fillStyle = PAPER;
  roundRect(c, 0, 0, TW, 1700, 34);
  c.fill();
  grain(c, 0, 0, TW, 1700, x.seed, 0x0F);

  drawPoster(c, img, TPAD, TPAD, TW - 2 * TPAD, artH, 18, x.name, { crop: 0.32, shadow: false });
  if (img) grain(c, TPAD, TPAD, TW - 2 * TPAD, artH, x.seed + 1, 0x16);

  let y = TPAD + artH + 62;
  line(c, 'ADMIT ONE', font(700, 25), CORAL_DEEP, TPAD, y, 'left', 8);
  line(c, x.status + (x.scope ? ` · ${x.scope.toUpperCase()}` : ''), font(700, 25), soft, TW - TPAD, y, 'right', 8);
  y += 26;
  const ts = x.name.length > 20 ? 64 : 78;
  y += text(c, x.name, font(600, ts), ts, INK, TPAD, y, inner, 2);
  const meta = [x.year, x.credit].filter(Boolean).join('  ·  ');
  if (meta) {
    y += 6;
    y += text(c, meta, font(400, 34), 34, rgba(INK, 0.62), TPAD, y, inner, 1);
  }

  // Perforation.
  y += 54;
  const perf = y;
  c.save();
  c.strokeStyle = rgba(INK, 0.28);
  c.lineWidth = 4;
  c.setLineDash([16, 14]);
  c.beginPath();
  c.moveTo(TPAD, perf);
  c.lineTo(TW - TPAD, perf);
  c.stroke();
  c.restore();
  y += 58;

  // The stub's fields, like a real ticket (the score as RATING).
  const fields = [
    x.score && ['RATING', `${x.score} / 10`],
    x.date && ['DATE', x.date],
    x.number > 0 && ['NO.', `${x.kind} ${x.number} of ${x.dateYear}`],
    x.place && ['ON', { cinema: 'Cinema', home_theatre: 'Home theatre', tv_laptop: 'TV / laptop', phone: 'Phone' }[x.place]],
    x.company && ['WITH', { alone: 'Just me', someone: 'Someone', group: 'A group' }[x.company]],
  ].filter(Boolean).slice(0, 6);
  const col = inner / 2;
  for (let r = 0; r < fields.length; r += 2) {
    let rowH = 0;
    fields.slice(r, r + 2).forEach(([k, v], i) => {
      const fx = TPAD + i * col;
      line(c, k, font(700, 22), soft, fx, y + 22, 'left', 6);
      rowH = Math.max(rowH, 34 + text(c, v, font(500, 36), 36, INK, fx, y + 34, col - 24, 2));
    });
    y += rowH + 30;
  }

  if (x.line) {
    y += 6;
    y += text(c, `“${x.line}”`, font(400, 42, SERIF, 'italic'), 42, rgba(INK, 0.86), TPAD, y, inner, 3);
    y += 34;
  }

  // Barcode, from the title and the watch, so every ticket is its own.
  y += 8;
  const rnd = random(x.seed);
  let bx = TPAD;
  c.fillStyle = INK;
  while (bx < TW - TPAD - 10) {
    const w = 2 * (1 + Math.floor(rnd() * 4));
    c.fillRect(bx, y, w, 84);
    bx += w + 2 * (1 + Math.floor(rnd() * 3));
  }
  y += 84 + TPAD;
  const h = Math.round(y);

  // Trim to the ticket, round its bottom corners, punch the notches.
  const out = document.createElement('canvas');
  out.width = TW;
  out.height = h;
  const o = out.getContext('2d');
  roundRect(o, 0, 0, TW, h, 34);
  o.clip();
  o.drawImage(cv, 0, 0);
  o.globalCompositeOperation = 'destination-out';
  o.beginPath();
  o.arc(0, perf, 30, 0, Math.PI * 2);
  o.arc(TW, perf, 30, 0, Math.PI * 2);
  o.fill();
  return { canvas: out, h };
}

function placard(c, x, img) {
  c.fillStyle = CREAM;
  c.fillRect(0, 0, W, H);
  const v = c.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, H * 0.75);
  v.addColorStop(0.45, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,.13)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
  grain(c, 0, 0, W, H, x.seed, 0x12);

  // The print: thin black frame, white mat, the poster.
  const pw = 580;
  const ph = 870;
  const mat = 44;
  const frame = 12;
  const fw = pw + 2 * (mat + frame);
  const fh = ph + 2 * (mat + frame);
  const fx = (W - fw) / 2;
  const fy = 236;
  c.save();
  c.shadowColor = 'rgba(0,0,0,.4)';
  c.shadowBlur = 80;
  c.shadowOffsetY = 26;
  c.fillStyle = INK;
  c.fillRect(fx, fy, fw, fh);
  c.restore();
  c.fillStyle = '#FBF9F5';
  c.fillRect(fx + frame, fy + frame, fw - 2 * frame, fh - 2 * frame);
  const ix = fx + frame + mat;
  const iy = fy + frame + mat;
  c.fillStyle = '#E4DED4';
  c.fillRect(ix - 3, iy - 3, pw + 6, ph + 6);
  drawPoster(c, img, ix, iy, pw, ph, 0, x.name, { shadow: false });
  if (img) grain(c, ix, iy, pw, ph, x.seed + 1, 0x14);

  // The wall label, under the frame, like a museum's.
  const lx = fx;
  const lw = fw;
  let y = fy + fh + 88;
  if (x.score) {
    line(c, x.score, font(700, 24), CORAL_DEEP, lx, y, 'left', 7);
    y += 26;
  }
  if (x.credit) y += text(c, x.credit, font(700, 34), 34, INK, lx, y, lw, 1) + 4;
  // The name in italic, the year upright after it.
  const ts = x.name.length > 22 ? 50 : 60;
  c.font = font(400, ts, SERIF, 'italic');
  const nameLines = wrap(c, x.name + (x.year ? `, ${x.year}` : ''), lw, 2);
  const lh = ts * 1.3;
  nameLines.forEach((l, i) => {
    const base = y + ts * 1.02 + i * lh;
    const cut = x.year && l.endsWith(`, ${x.year}`) ? l.length - `, ${x.year}`.length : l.length;
    c.font = font(400, ts, SERIF, 'italic');
    c.fillStyle = INK;
    c.textAlign = 'left';
    c.fillText(l.slice(0, cut), lx, base);
    if (cut < l.length) {
      const w = c.measureText(l.slice(0, cut)).width;
      c.font = font(400, ts, SERIF);
      c.fillText(l.slice(cut), lx + w, base);
    }
  });
  y += nameLines.length * lh;
  if (x.how) {
    y += 10;
    y += text(c, x.how, font(400, 30), 30, rgba(INK, 0.6), lx, y, lw, 2);
  }
  if (x.line) {
    y += 30;
    y += text(c, x.line, font(400, 36, SERIF), 36, rgba(INK, 0.84), lx, y, lw, 3);
  }
  const acc = [
    x.status !== 'WATCHED' ? x.status : '',
    x.scope.toUpperCase(),
    x.date.toUpperCase(),
    x.number > 0 ? `NO. ${x.number} OF ${x.dateYear}` : '',
  ].filter(Boolean).join('   ');
  y += 36;
  c.font = font(500, 22);
  line(c, ellipsize(c, acc, lw - acc.length * 5), font(500, 22), rgba(INK, 0.48), lx, Math.min(y + 22, H - 250), 'left', 5);
}

/**
 * Draws the card into [canvas] (1080×1920). [x] holds what it may print: name, year, credit, status (WATCHED,
 * REWATCHED, WATCHING), scope ("S2"), number (nth of the year, 0 = none), kind ("Film"/"Show"), date, dateYear,
 * place / company / how (when shown), score (when shown), line (when shown), seed.
 */
export function draw(canvas, template, x, img) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, W, H);
  if (template === 'TICKET') ticket(c, x, img);
  else if (template === 'PLACARD') placard(c, x, img);
  else poster(c, x, img);
}
