import { createPlaceholder } from './placeholder.js';

/**
 * Scroll-controlled film.
 * - If /public/frames/manifest.json exists (created by `npm run frames -- video.mp4`),
 *   it plays the real video as an image sequence on canvas.
 * - Otherwise it renders the procedural placeholder film.
 */
export class Film {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.target = 0;
    this.current = 0;
    this.dirty = true;
    this.visible = true;
    this.mode = 'placeholder';
    this.frames = [];
    this.w = 0;
    this.h = 0;
  }

  async init(onProgress = () => {}) {
    this.resize();
    window.addEventListener('resize', () => this.resize());
    new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible) this.dirty = true;
    }).observe(this.canvas.parentElement);

    const base = import.meta.env.BASE_URL;
    try {
      const res = await fetch(`${base}frames/manifest.json`, { cache: 'no-cache' });
      const type = res.headers.get('content-type') || '';
      if (res.ok && type.includes('json')) {
        const m = await res.json();
        const set = window.innerWidth < 768 && m.mobile ? m.mobile : m.desktop;
        if (set?.count) {
          this.mode = 'frames';
          await this.loadFrames(set, base, onProgress);
          return;
        }
      }
    } catch {
      /* no frames yet → placeholder */
    }
    this.renderPlaceholder = createPlaceholder();
    onProgress(1);
  }

  async loadFrames(set, base, onProgress) {
    const { count } = set;
    const pad = set.pad || 4;
    const ext = set.ext || 'webp';
    const url = (i) => `${base}${set.path}${String(i + 1).padStart(pad, '0')}.${ext}`;
    this.frames = new Array(count);

    // Coarse-to-fine order: every 16th frame first, then fill the gaps.
    const order = [];
    const seen = new Set();
    for (const step of [16, 8, 4, 2, 1]) {
      for (let i = 0; i < count; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    }
    const loadOne = (i) => new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { this.frames[i] = img; this.dirty = true; resolve(); };
      img.onerror = () => resolve();
      img.src = url(i);
    });
    const pool = async (items, n, fn) => {
      let k = 0;
      await Promise.all(Array.from({ length: n }, async () => {
        while (k < items.length) await fn(items[k++]);
      }));
    };

    const critical = order.slice(0, Math.max(1, Math.ceil(count / 8)));
    let done = 0;
    await pool(critical, 6, async (i) => { await loadOne(i); onProgress(++done / critical.length); });
    pool(order.slice(critical.length), 4, loadOne); // rest streams in the background
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);
    const r = this.canvas.getBoundingClientRect();
    this.w = r.width;
    this.h = r.height;
    this.dpr = dpr;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.dirty = true;
  }

  setProgress(p) {
    this.target = Math.min(1, Math.max(0, p));
  }

  /** Called every animation frame. */
  tick() {
    const d = this.target - this.current;
    if (Math.abs(d) > 0.00005) { this.current += d * 0.2; this.dirty = true; }
    else if (this.current !== this.target) { this.current = this.target; this.dirty = true; }
    if (this.dirty && this.visible) { this.draw(); this.dirty = false; }
  }

  draw() {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.mode === 'frames') this.drawFrame(this.current);
    else if (this.renderPlaceholder) this.renderPlaceholder(ctx, w, h, this.current);
  }

  drawFrame(p) {
    const { frames, ctx, w, h } = this;
    const idx = Math.round(p * (frames.length - 1));
    let img = frames[idx];
    for (let o = 1; !img && o < frames.length; o++) img = frames[idx - o] || frames[idx + o];
    if (!img) return;
    // object-fit: cover
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
}
