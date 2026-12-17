// Talk about it, in a browser (Voice.kt's Recorder + Transcriber): the mic is recorded as a memo the phone can play,
// and, where the browser can, your words are written down as you speak.
//
// Audio: Ogg/Opus where the browser records it (Firefox; the phone's own format, .ogg), else AAC in MP4 (Safari,
// recent Chrome; .m4a, the phone's fallback format), else Opus in WebM (.webm, which Android plays too).
// Words: the Web Speech API. On this device when the browser offers it (Chrome's on-device recognition), otherwise
// the browser's own speech service (Chrome sends the audio to Google, Safari to Apple). Firefox has none: the memo
// is still kept.

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export const canTranscribe = !!SR;

/** "quote, do not go gentle… end quote" keeps the rest as a line you kept (LogScreen.SPOKEN_LINE / END_QUOTE). */
export const SPOKEN_LINE = /^\W*quote\b[\s,:.-]*(.+)$/i;
export const END_QUOTE = /[\s,.]*\b(end quote|unquote)\W*$/i;

function pickFormat() {
  const options = [
    ['audio/ogg;codecs=opus', 'ogg'],
    ['audio/mp4;codecs=mp4a.40.2', 'm4a'],
    ['audio/mp4', 'm4a'],
    ['audio/webm;codecs=opus', 'webm'],
    ['audio/webm', 'webm'],
  ];
  for (const [mime, ext] of options) if (MediaRecorder.isTypeSupported?.(mime)) return { mime, ext };
  return { mime: '', ext: 'webm' };
}

/** Whether words stay on this device: 'local', 'service' (the browser's speech service) or 'none'. */
export async function transcriptionMode(lang) {
  if (!SR) return 'none';
  try {
    if (typeof SR.available === 'function') {
      const a = await SR.available({ langs: [lang], processLocally: true });
      if (a === 'available') return 'local';
      if (a === 'downloadable' && typeof SR.install === 'function') {
        // Fetch the on-device model for next time; this time the service writes it down.
        SR.install({ langs: [lang], processLocally: true }).catch(() => {});
      }
    }
  } catch { /* older API shape */ }
  return 'service';
}

/** The memo's waveform: 48 bars, 8–100, loudest = 100 (Waves.bars). */
function bars(levels, n = 48) {
  if (!levels.length) return [];
  const k = Math.min(n, levels.length);
  const peak = Math.max(0.02, ...levels);
  return Array.from({ length: k }, (_, i) => {
    const from = Math.floor((i * levels.length) / k);
    const to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / k));
    const v = Math.max(...levels.slice(from, to)) / peak;
    return Math.max(8, Math.min(100, Math.round(8 + v * 92)));
  });
}

/**
 * One recording. Callbacks: onLevel(0..1), onPartial(text), onSegment(text) for each finished phrase, onError(msg).
 * stop() resolves to { blob, ext, mime, durationMs, wave } or null if nothing was recorded.
 */
export class Recorder {
  constructor({ lang = navigator.language || 'en-US', onLevel, onPartial, onSegment, onError } = {}) {
    Object.assign(this, { lang, onLevel, onPartial, onSegment, onError });
    this.levels = [];
    this.chunks = [];
    this.elapsed = 0;
    this.paused = false;
    this.mode = 'none';
  }

  get elapsedMs() {
    return this.elapsed + (this.paused || !this.since ? 0 : performance.now() - this.since);
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const { mime, ext } = pickFormat();
    this.ext = ext;
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
    this.mime = this.rec.mimeType || mime || 'audio/webm';
    this.rec.ondataavailable = (e) => { if (e.data?.size) this.chunks.push(e.data); };
    this.rec.start(1000);
    this.since = performance.now();

    // Levels for the live wave and the memo's bars.
    try {
      this.ctx = new AudioContext();
      const src = this.ctx.createMediaStreamSource(this.stream);
      const an = this.ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      this.timer = setInterval(() => {
        if (this.paused) return;
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        this.levels.push(rms);
        this.onLevel?.(Math.min(1, rms * 6));
      }, 100);
    } catch { /* no wave: fine */ }

    if (SR) {
      this.mode = await transcriptionMode(this.lang);
      this.listen();
    }
  }

  listen() {
    const r = new SR();
    r.lang = this.lang;
    r.continuous = true;
    r.interimResults = true;
    if (this.mode === 'local' && 'processLocally' in r) r.processLocally = true;
    r.onresult = (e) => {
      let partial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) this.onSegment?.(res[0].transcript);
        else partial += res[0].transcript;
      }
      this.onPartial?.(partial);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.words = false;
        this.onError?.('This browser won’t transcribe here; the memo is still kept.');
      } else if (e.error === 'language-not-supported') {
        this.words = false;
        this.onError?.('This browser can’t transcribe this language; the memo is still kept.');
      }
    };
    // Recognition stops on silence: start it again while recording.
    r.onend = () => {
      this.onPartial?.('');
      if (this.rec?.state === 'recording' && this.words !== false && !this.paused) {
        try { r.start(); } catch { /* already starting */ }
      }
    };
    this.words = true;
    this.sr = r;
    try { r.start(); } catch { /* fine */ }
  }

  pause() {
    if (!this.rec || this.paused) return;
    this.rec.pause();
    this.elapsed += performance.now() - this.since;
    this.paused = true;
    try { this.sr?.stop(); } catch { /* fine */ }
  }

  resume() {
    if (!this.rec || !this.paused) return;
    this.rec.resume();
    this.since = performance.now();
    this.paused = false;
    try { this.sr?.start(); } catch { /* fine */ }
  }

  /** Stops everything; the words still on their way arrive through onSegment a moment later. */
  stop() {
    return new Promise((resolve) => {
      const durationMs = Math.round(this.elapsedMs);
      clearInterval(this.timer);
      this.paused = true;
      try { this.sr?.stop(); } catch { /* fine */ }
      const done = () => {
        this.stream?.getTracks().forEach((t) => t.stop());
        this.ctx?.close().catch(() => {});
        const blob = this.chunks.length ? new Blob(this.chunks, { type: this.mime }) : null;
        resolve(blob && durationMs > 600 ? { blob, ext: this.ext, mime: this.mime.split(';')[0], durationMs, wave: bars(this.levels) } : null);
      };
      if (!this.rec || this.rec.state === 'inactive') { done(); return; }
      this.rec.onstop = done;
      this.rec.stop();
    });
  }
}
