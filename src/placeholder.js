/**
 * Procedural placeholder "film".
 * Renders the same story the real video will tell, driven by progress p (0..1):
 * blueprint → structure rises → facade → fly into interior → renovation → dusk pull-back.
 * Swapped out automatically once real frames exist in /public/frames (see film.js).
 */

const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, a, b) => clamp((p - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

const rgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixHex = (a, b, t) => {
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(',')})`;
};
const shade = (h, f) => {
  const [r, g, b] = rgb(h);
  return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
};
const hash = (a, b, c) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
};

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/* ---------- building constants ---------- */
const W = 5, D = 4, FH = 1.05, N = 7, H = N * FH, SLAB = 0.14;

const NEIGHBORS = [
  { x0: -8, y0: 0.5, x1: -4.2, y1: 4, h: 3.6 },
  { x0: -4.5, y0: -7, x1: -1.2, y1: -3.6, h: 6.2 },
  { x0: W + 2.6, y0: -3, x1: W + 5.6, y1: 0.4, h: 5.2 },
  { x0: W + 2.4, y0: D + 2.2, x1: W + 5, y1: D + 4.6, h: 2.2 },
  { x0: -5.4, y0: D + 2.6, x1: -2.6, y1: D + 5, h: 1.8 },
];
const TREES = [[-1.4, D + 1.3], [1.4, D + 2.1], [W + 1.1, D + 1.6], [-1.9, -0.6], [W + 1.5, 1.2]];

function box(ctx, P, x0, y0, z0, x1, y1, z1, col, stroke) {
  const top = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)];
  const right = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)];
  const left = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
  ctx.fillStyle = col.left; poly(ctx, left); ctx.fill();
  ctx.fillStyle = col.right; poly(ctx, right); ctx.fill();
  ctx.fillStyle = col.top; poly(ctx, top); ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    for (const f of [left, right, top]) { poly(ctx, f); ctx.stroke(); }
  }
}

/** Windows on the two visible faces of a box. */
function windows(ctx, P, b, o) {
  const faces = [
    { n: o.cols[0], pt: (u, v) => P(mix(b.x0, b.x1, u), b.y1, mix(b.z0, b.z1, v)) }, // left face (y = y1)
    { n: o.cols[1], pt: (u, v) => P(b.x1, mix(b.y0, b.y1, u), mix(b.z0, b.z1, v)) }, // right face (x = x1)
  ];
  faces.forEach((f, fi) => {
    for (let i = 0; i < f.n; i++) {
      const u0 = (i + o.gap) / f.n, u1 = (i + 1 - o.gap) / f.n;
      const q = [f.pt(u0, o.v0), f.pt(u1, o.v0), f.pt(u1, o.v1), f.pt(u0, o.v1)];
      ctx.fillStyle = fi === 0 ? o.glassL : o.glassR;
      poly(ctx, q); ctx.fill();
      const lit = o.lit > 0 && hash(o.seed, fi, i) < o.lit;
      if (lit) {
        ctx.save();
        ctx.globalAlpha *= clamp((o.lit - hash(o.seed, fi, i)) * 4);
        ctx.fillStyle = hash(o.seed + 3, fi, i) > 0.5 ? '#f2c47e' : '#e9b36a';
        poly(ctx, q); ctx.fill();
        ctx.restore();
      }
    }
  });
}

/* Horizontal framing of the building (desktop): sits opposite the chapter text. */
const CAM_X = [[0, 0.66], [0.27, 0.66], [0.32, 0.36], [0.44, 0.36], [0.5, 0.5], [0.8, 0.5], [0.9, 0.64], [1, 0.64]];
function camX(p) {
  for (let i = 1; i < CAM_X.length; i++) {
    const [p1, v1] = CAM_X[i];
    const [p0, v0] = CAM_X[i - 1];
    if (p <= p1) return mix(v0, v1, ease(range(p, p0, p1)));
  }
  return CAM_X[CAM_X.length - 1][1];
}

/* ================= EXTERIOR ================= */
function drawExterior(ctx, w, h, p, mobile) {
  const zt = p < 0.65 ? ease(range(p, 0.43, 0.53)) : 1 - ease(range(p, 0.79, 0.92));
  const dusk = range(p, 0.8, 0.95);
  const baseZoom = mix(1, 0.84, ease(range(p, 0.84, 1)));
  const S0 = Math.min((h * (mobile ? 0.46 : 0.6)) / 11.85, (w * (mobile ? 0.6 : 0.38)) / 7.8);
  const S = S0 * baseZoom * mix(1, 9, Math.pow(zt, 2.2));
  const cx = w * mix(mobile ? 0.5 : camX(p), 0.5, zt), cy = h * (mobile ? 0.27 : 0.5);
  const F = [mix(W / 2, W, zt), mix(D / 2, D * 0.5, zt), mix(H / 2, 3 * FH + 0.5, zt)];
  const P = (x, y, z) => [
    cx + (x - y - (F[0] - F[1])) * COS * S,
    cy + (x + y - (F[0] + F[1])) * SIN * S - (z - F[2]) * S,
  ];
  const lightK = 1 - dusk * 0.5;

  /* sky */
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, mixHex('#141517', '#0b0d13', dusk));
  sky.addColorStop(1, mixHex('#28251f', '#4a3222', dusk));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.95, 0, w * 0.5, h * 0.95, Math.max(w, h) * 0.8);
  glow.addColorStop(0, `rgba(201,164,106,${0.1 + 0.2 * dusk})`);
  glow.addColorStop(1, 'rgba(201,164,106,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  /* blueprint grid */
  const gridA = mix(1, 0.3, range(p, 0.14, 0.35)) * (1 - dusk * 0.85);
  if (gridA > 0.01) {
    const R = 8;
    ctx.lineWidth = 1;
    for (let i = -R; i <= W + R; i++) {
      for (let j = -R; j < D + R; j++) {
        const d1 = Math.hypot(i - W / 2, j + 0.5 - D / 2);
        const a1 = gridA * Math.pow(clamp(1 - d1 / (R + 1)), 1.5) * 0.4;
        if (a1 > 0.01) { ctx.strokeStyle = `rgba(176,141,87,${a1})`; line(ctx, P(i, j, 0), P(i, j + 1, 0)); }
      }
    }
    for (let j = -R; j <= D + R; j++) {
      for (let i = -R; i < W + R; i++) {
        const d2 = Math.hypot(i + 0.5 - W / 2, j - D / 2);
        const a2 = gridA * Math.pow(clamp(1 - d2 / (R + 1)), 1.5) * 0.4;
        if (a2 > 0.01) { ctx.strokeStyle = `rgba(176,141,87,${a2})`; line(ctx, P(i, j, 0), P(i + 1, j, 0)); }
      }
    }
  }

  /* soft ground shadow */
  const c0 = P(W / 2, D / 2, 0);
  const sh = ctx.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], (W + D) * S * 0.75);
  sh.addColorStop(0, 'rgba(0,0,0,0.45)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, w, h);
  if (dusk > 0) {
    const lp = P(W / 2, D + 0.6, 0);
    const lg = ctx.createRadialGradient(lp[0], lp[1], 0, lp[0], lp[1], W * S);
    lg.addColorStop(0, `rgba(242,196,126,${0.22 * dusk})`);
    lg.addColorStop(1, 'rgba(242,196,126,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
  }

  /* neighbours (behind) */
  const nbA = range(p, 0.82, 0.97);
  const drawNeighbor = (n, k) => {
    ctx.save();
    ctx.globalAlpha = nbA;
    const rise = easeOut(nbA);
    const b = { x0: n.x0, y0: n.y0, x1: n.x1, y1: n.y1, z0: 0, z1: n.h * rise };
    box(ctx, P, b.x0, b.y0, 0, b.x1, b.y1, b.z1, { top: '#3b3936', left: '#2f2d2a', right: '#252321' });
    const floors = Math.floor(n.h / 0.9);
    for (let f = 0; f < floors; f++) {
      const fz0 = f * 0.9 * rise, fz1 = (f + 1) * 0.9 * rise;
      windows(ctx, P, { ...b, z0: fz0, z1: fz1 }, {
        cols: [3, 3], gap: 0.25, v0: 0.3, v1: 0.75, glassL: 'rgba(20,20,22,.7)', glassR: 'rgba(15,15,17,.7)',
        lit: dusk * 0.55, seed: k * 17 + f,
      });
    }
    ctx.restore();
  };
  if (nbA > 0) NEIGHBORS.forEach((n, k) => { if ((n.x0 + n.x1 + n.y0 + n.y1) / 2 < (W + D) / 2) drawNeighbor(n, k); });

  /* foundation */
  const fA = range(p, 0.09, 0.14);
  if (fA > 0) {
    ctx.save();
    ctx.globalAlpha = fA;
    box(ctx, P, -0.35, -0.35, -0.22, W + 0.35, D + 0.35, -0.22 + 0.22 * easeOut(fA), {
      top: shade('#bdb5a8', lightK), left: shade('#8f877b', lightK), right: shade('#756e64', lightK),
    }, 'rgba(0,0,0,.25)');
    ctx.restore();
  }

  /* structure + facade */
  const fp = range(p, 0.12, 0.32) * N;
  const fac = range(p, 0.3, 0.43) * N;
  const concrete = { top: shade('#d3ccc0', lightK), left: shade('#b0a99c', lightK), right: shade('#8e877c', lightK) };
  const wall = { top: shade('#ebe3d5', lightK), left: shade('#dccfb8', lightK), right: shade('#b9ab93', lightK) };
  const cs = 0.22;
  const cols = [[0, 0], [W - cs, 0], [0, D - cs], [W / 2 - cs / 2, D - cs], [W - cs, D / 2 - cs / 2], [W - cs, D - cs]]
    .sort((a, b) => a[0] + a[1] - (b[0] + b[1]));

  for (let f = 0; f < N; f++) {
    const b = clamp(fp - f);
    if (b <= 0) break;
    const z0 = f * FH;
    const ch = (FH - SLAB) * easeOut(b);
    ctx.save();
    ctx.globalAlpha = clamp(b * 3);
    for (const [x, y] of cols) box(ctx, P, x, y, z0, x + cs, y + cs, z0 + ch, concrete, 'rgba(0,0,0,.18)');
    ctx.restore();

    const wa = clamp(fac - f);
    if (wa > 0) {
      ctx.save();
      ctx.globalAlpha = wa;
      const wb = { x0: 0.01, y0: 0.01, x1: W - 0.01, y1: D - 0.01, z0, z1: z0 + FH - SLAB };
      box(ctx, P, wb.x0, wb.y0, wb.z0, wb.x1, wb.y1, wb.z1, wall, 'rgba(0,0,0,.12)');
      const lobby = f === 0;
      windows(ctx, P, wb, {
        cols: lobby ? [3, 2] : [4, 3], gap: lobby ? 0.06 : 0.16, v0: lobby ? 0.06 : 0.2, v1: lobby ? 0.94 : 0.84,
        glassL: shade('#3a4148', mix(1, 0.6, dusk)), glassR: shade('#2b3137', mix(1, 0.6, dusk)),
        lit: lobby ? dusk * 1.2 : dusk * 0.95, seed: f * 13 + 1,
      });
      ctx.restore();
    }

    const sA = range(b, 0.75, 1);
    if (sA > 0) {
      ctx.save();
      ctx.globalAlpha = sA;
      const dz = (1 - easeOut(sA)) * 0.6;
      box(ctx, P, -0.08, -0.08, z0 + FH - SLAB + dz, W + 0.08, D + 0.08, z0 + FH + dz, concrete, 'rgba(0,0,0,.2)');
      ctx.restore();
    }
  }

  /* roof */
  const roofA = range(p, 0.42, 0.45);
  if (roofA > 0) {
    ctx.save();
    ctx.globalAlpha = roofA;
    box(ctx, P, -0.08, -0.08, H, W + 0.08, D + 0.08, H + 0.2, wall, 'rgba(0,0,0,.15)');
    box(ctx, P, W * 0.5, D * 0.15, H + 0.2, W * 0.85, D * 0.5, H + 0.7, concrete, 'rgba(0,0,0,.15)');
    ctx.restore();
  }

  /* crane */
  const ca = range(p, 0.11, 0.16) * (1 - range(p, 0.4, 0.46));
  if (ca > 0) {
    ctx.save();
    ctx.globalAlpha = ca;
    ctx.strokeStyle = 'rgba(201,164,106,.9)';
    ctx.lineWidth = Math.max(1, S * 0.025);
    const mx = W + 1.6, my = -1.4, top = H + 1.8;
    const segs = 14;
    line(ctx, P(mx, my, 0), P(mx, my, top));
    line(ctx, P(mx + 0.3, my, 0), P(mx + 0.3, my, top));
    for (let i = 0; i < segs; i++) {
      const z0 = (i / segs) * top, z1 = ((i + 1) / segs) * top;
      line(ctx, P(mx, my, z0), P(mx + 0.3, my, z1));
    }
    const jx0 = -1.6, jx1 = mx + 2.4;
    line(ctx, P(jx0, my, top), P(jx1, my, top));
    line(ctx, P(jx0 + 0.8, my, top + 0.3), P(jx1 - 0.6, my, top + 0.3));
    for (let x = jx0 + 0.8; x < jx1 - 0.6; x += 0.6) line(ctx, P(x, my, top + 0.3), P(x + 0.3, my, top));
    line(ctx, P(mx + 0.15, my, top + 1.1), P(jx0 + 0.8, my, top + 0.3));
    line(ctx, P(mx + 0.15, my, top + 1.1), P(jx1 - 0.6, my, top + 0.3));
    const tx = mix(W * 0.85, W * 0.2, range(p, 0.12, 0.38));
    const hookZ = clamp(fp, 0, N) * FH + 0.9;
    line(ctx, P(tx, my, top), P(tx, my, hookZ));
    ctx.fillStyle = 'rgba(201,164,106,.9)';
    poly(ctx, [P(tx - 0.5, my, hookZ), P(tx + 0.5, my, hookZ), P(tx + 0.5, my, hookZ - 0.12), P(tx - 0.5, my, hookZ - 0.12)]);
    ctx.fill();
    ctx.restore();
  }

  /* ghost blueprint wireframe + dimensions */
  const ghostA = 0.75 * (1 - range(p, 0.28, 0.4));
  if (ghostA > 0.01) {
    ctx.save();
    ctx.globalAlpha = ghostA;
    ctx.strokeStyle = '#c9a46a';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    const draw = clamp(p / 0.06 + 0.35);
    for (let f = 0; f <= N; f++) {
      if (f / N > draw) break;
      const z = f * FH;
      poly(ctx, [P(0, 0, z), P(W, 0, z), P(W, D, z), P(0, D, z)]);
      ctx.stroke();
    }
    const vh = H * draw;
    for (const [x, y] of [[0, 0], [W, 0], [0, D], [W, D]]) line(ctx, P(x, y, 0), P(x, y, vh));
    ctx.setLineDash([]);
    ctx.lineWidth = 1.4;
    poly(ctx, [P(0, 0, 0), P(W, 0, 0), P(W, D, 0), P(0, D, 0)]);
    ctx.stroke();

    // dimension lines
    ctx.lineWidth = 1;
    const tick = 0.25;
    const a = P(0, D + 1, 0), b = P(W, D + 1, 0);
    line(ctx, a, b);
    line(ctx, P(0, D + 1 - tick, 0), P(0, D + 1 + tick, 0));
    line(ctx, P(W, D + 1 - tick, 0), P(W, D + 1 + tick, 0));
    const c = P(W + 1, 0, 0), d = P(W + 1, D, 0);
    line(ctx, c, d);
    line(ctx, P(W + 1 - tick, 0, 0), P(W + 1 + tick, 0, 0));
    line(ctx, P(W + 1 - tick, D, 0), P(W + 1 + tick, D, 0));
    ctx.fillStyle = '#c9a46a';
    ctx.font = `500 ${Math.max(10, Math.round(S * 0.18))}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const m1 = P(W / 2, D + 1.7, 0), m2 = P(W + 1.7, D / 2, 0);
    ctx.fillText('18.00 M', m1[0], m1[1]);
    ctx.fillText('14.40 M', m2[0], m2[1]);
    ctx.restore();
  }

  /* neighbours (front) + trees */
  if (nbA > 0) NEIGHBORS.forEach((n, k) => { if ((n.x0 + n.x1 + n.y0 + n.y1) / 2 >= (W + D) / 2) drawNeighbor(n, k); });
  const tA = range(p, 0.84, 0.96);
  if (tA > 0) {
    ctx.save();
    ctx.globalAlpha = tA;
    for (const [x, y] of TREES) {
      ctx.strokeStyle = '#3a342c';
      ctx.lineWidth = Math.max(1, S * 0.05);
      line(ctx, P(x, y, 0), P(x, y, 0.55));
      const c = P(x, y, 0.95 * easeOut(tA));
      ctx.fillStyle = '#3c4436';
      ctx.beginPath();
      ctx.ellipse(c[0], c[1], S * 0.42, S * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.beginPath();
      ctx.ellipse(c[0] - S * 0.12, c[1] - S * 0.14, S * 0.18, S * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/* ================= INTERIOR ================= */
function roomGeom(w, h) {
  const vx = w * 0.5, vy = h * 0.47;
  const bw = Math.min(w * 0.6, h * 1.05), bh = bw * 0.56;
  const x0 = vx - bw / 2, x1 = vx + bw / 2, y0 = vy - bh * 0.55, y1 = vy + bh * 0.45;
  const L = -w * 0.06, R = w * 1.06, T = -h * 0.06, B = h * 1.06;
  const fpt = (u, d) => [mix(mix(x0, x1, u), mix(L, R, u), d), mix(y1, B, d)];
  return { vx, vy, bw, bh, x0, x1, y0, y1, L, R, T, B, fpt };
}

function drawRoom(ctx, w, h, isNew, ip) {
  const g = roomGeom(w, h);
  const { bw, bh, x0, x1, y0, y1, L, R, T, B, fpt } = g;
  const C = isNew
    ? { ceil: '#f1ece3', back: '#e8dfcf', left: '#dbd0bc', right: '#d0c4ae', floor: '#8a6847' }
    : { ceil: '#9a9893', back: '#8e8c87', left: '#7f7d78', right: '#757370', floor: '#5d5b57' };

  ctx.fillStyle = C.ceil; poly(ctx, [[L, T], [R, T], [x1, y0], [x0, y0]]); ctx.fill();
  ctx.fillStyle = C.floor; poly(ctx, [[x0, y1], [x1, y1], [R, B], [L, B]]); ctx.fill();
  ctx.fillStyle = C.left; poly(ctx, [[L, T], [x0, y0], [x0, y1], [L, B]]); ctx.fill();
  ctx.fillStyle = C.right; poly(ctx, [[R, T], [x1, y0], [x1, y1], [R, B]]); ctx.fill();
  ctx.fillStyle = C.back; ctx.fillRect(x0, y0, bw, bh);

  // floor detail
  ctx.lineWidth = 1;
  if (isNew) {
    ctx.strokeStyle = 'rgba(0,0,0,.12)';
    for (let i = 1; i < 16; i++) line(ctx, fpt(i / 16, 0), fpt(i / 16, 1));
    for (let k = 1; k < 7; k++) {
      const d = Math.pow(k / 7, 1.7);
      line(ctx, fpt(0, d), fpt(1, d));
    }
    const fg = ctx.createLinearGradient(0, y1, 0, B);
    fg.addColorStop(0, 'rgba(255,255,255,.08)');
    fg.addColorStop(1, 'rgba(0,0,0,.18)');
    ctx.fillStyle = fg; poly(ctx, [[x0, y1], [x1, y1], [R, B], [L, B]]); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    const cr = [[0.1, 0.2], [0.25, 0.35], [0.22, 0.55], [0.38, 0.7], [0.36, 0.95]];
    cr.forEach(([u, d], i) => { const q = fpt(u, d); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
    ctx.stroke();
    for (const [u, d, r] of [[0.7, 0.4, 0.09], [0.3, 0.75, 0.12], [0.55, 0.15, 0.06]]) {
      const q = fpt(u, d);
      const s = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], bw * r);
      s.addColorStop(0, 'rgba(30,28,25,.35)');
      s.addColorStop(1, 'rgba(30,28,25,0)');
      ctx.fillStyle = s; ctx.fillRect(q[0] - bw * r, q[1] - bw * r, bw * r * 2, bw * r * 2);
    }
  }

  // window
  const wx0 = x0 + bw * 0.56, wx1 = x0 + bw * 0.93, wy0 = y0 + bh * 0.12, wy1 = y0 + bh * 0.8;
  const out = ctx.createLinearGradient(0, wy0, 0, wy1);
  if (isNew) { out.addColorStop(0, '#9fb2c2'); out.addColorStop(1, '#eadccb'); }
  else { out.addColorStop(0, '#6c7174'); out.addColorStop(1, '#8f8f88'); }
  ctx.fillStyle = out; ctx.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  ctx.fillStyle = isNew ? 'rgba(70,78,88,.35)' : 'rgba(40,40,40,.35)';
  const sky = [[0, 0.55], [0.12, 0.4], [0.22, 0.62], [0.35, 0.3], [0.48, 0.5], [0.6, 0.45], [0.72, 0.6], [0.85, 0.35], [1, 0.5]];
  ctx.beginPath();
  ctx.moveTo(wx0, wy1);
  sky.forEach(([u, v], i) => {
    const x = mix(wx0, wx1, u), y = mix(wy0, wy1, v);
    ctx.lineTo(x, y);
    if (i < sky.length - 1) ctx.lineTo(mix(wx0, wx1, sky[i + 1][0]), y);
  });
  ctx.lineTo(wx1, wy1); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = isNew ? '#2b2723' : '#4a4844';
  ctx.lineWidth = Math.max(2, bw * 0.008);
  ctx.strokeRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  line(ctx, [(wx0 + wx1) / 2, wy0], [(wx0 + wx1) / 2, wy1]);
  line(ctx, [wx0, mix(wy0, wy1, 0.62)], [wx1, mix(wy0, wy1, 0.62)]);
  if (!isNew) {
    ctx.strokeStyle = 'rgba(30,30,30,.5)';
    ctx.lineWidth = 1;
    line(ctx, [mix(wx0, wx1, 0.55), wy0 + 4], [mix(wx0, wx1, 0.8), mix(wy0, wy1, 0.5)]);
    line(ctx, [mix(wx0, wx1, 0.8), mix(wy0, wy1, 0.5)], [mix(wx0, wx1, 0.95), mix(wy0, wy1, 0.45)]);
  }

  // skirting / cove
  ctx.fillStyle = isNew ? '#cfc3ad' : '#6e6c67';
  ctx.fillRect(x0, y1 - bh * 0.03, bw, bh * 0.03);

  if (!isNew) {
    // cracks, brick patch, bare bulb, bucket
    ctx.strokeStyle = 'rgba(40,38,35,.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    [[0.08, 0.05], [0.14, 0.2], [0.11, 0.33], [0.19, 0.48]].forEach(([u, v], i) => {
      const x = x0 + bw * u, y = y0 + bh * v; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#7a6357' : '#6d584d';
      ctx.fillRect(x0 + bw * (0.22 + c * 0.045 + (r % 2) * 0.02), y0 + bh * (0.5 + r * 0.06), bw * 0.04, bh * 0.05);
    }
    const bx = g.vx - bw * 0.1;
    ctx.strokeStyle = '#3d3b38'; ctx.lineWidth = 1.5;
    line(ctx, [bx, T], [bx, y0 + bh * 0.18]);
    const bulb = ctx.createRadialGradient(bx, y0 + bh * 0.2, 0, bx, y0 + bh * 0.2, bw * 0.12);
    bulb.addColorStop(0, 'rgba(240,235,200,.5)'); bulb.addColorStop(1, 'rgba(240,235,200,0)');
    ctx.fillStyle = bulb; ctx.fillRect(bx - bw * 0.12, y0, bw * 0.24, bh * 0.4);
    ctx.fillStyle = '#e8e2c8'; ctx.beginPath(); ctx.arc(bx, y0 + bh * 0.2, bw * 0.012, 0, Math.PI * 2); ctx.fill();
    const bq = fpt(0.22, 0.32);
    ctx.fillStyle = '#9a9690'; rr(ctx, bq[0] - bw * 0.03, bq[1] - bw * 0.06, bw * 0.06, bw * 0.06, 3); ctx.fill();
    ctx.fillStyle = '#c7c2b8'; ctx.beginPath(); ctx.ellipse(bq[0], bq[1] - bw * 0.06, bw * 0.03, bw * 0.008, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }

  /* ---- new room furnishings (appear sequentially) ---- */
  const it = (a, b) => easeOut(range(ip, a, b));
  const drop = (a) => (1 - a) * -bh * 0.08;

  // light patch from window
  ctx.fillStyle = `rgba(255,240,215,${0.16 * it(0, 0.3)})`;
  poly(ctx, [fpt(0.55, 0.04), fpt(0.95, 0.04), fpt(1.15, 0.6), fpt(0.62, 0.6)]); ctx.fill();

  // cove light
  const cove = ctx.createLinearGradient(0, y0, 0, y0 + bh * 0.25);
  cove.addColorStop(0, `rgba(255,220,170,${0.45 * it(0, 0.2)})`);
  cove.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = cove; ctx.fillRect(x0, y0, bw, bh * 0.25);

  // artwork
  let a = it(0.4, 0.6);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, drop(a));
    const ax = x0 + bw * 0.14, ay = y0 + bh * 0.14, aw = bw * 0.26, ah = bh * 0.3;
    ctx.fillStyle = '#f5f1ea'; ctx.fillRect(ax, ay, aw, ah);
    ctx.fillStyle = '#b08d57'; ctx.beginPath(); ctx.arc(ax + aw * 0.62, ay + ah * 0.45, ah * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2723'; ctx.fillRect(ax + aw * 0.18, ay + ah * 0.58, aw * 0.5, ah * 0.08);
    ctx.strokeStyle = '#2b2723'; ctx.lineWidth = Math.max(2, bw * 0.007); ctx.strokeRect(ax, ay, aw, ah);
    ctx.restore();
  }

  // rug
  a = it(0, 0.2);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha *= a;
    ctx.fillStyle = '#cbbda3'; poly(ctx, [fpt(0.12, 0.1), fpt(0.62, 0.1), fpt(0.7, 0.45), fpt(0.06, 0.45)]); ctx.fill();
    ctx.strokeStyle = 'rgba(176,141,87,.8)'; ctx.lineWidth = 1.2;
    poly(ctx, [fpt(0.15, 0.13), fpt(0.59, 0.13), fpt(0.66, 0.42), fpt(0.09, 0.42)]); ctx.stroke();
    ctx.restore();
  }

  // sofa
  a = it(0.1, 0.35);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, drop(a));
    const sx0 = x0 + bw * 0.06, sx1 = x0 + bw * 0.5, sw = sx1 - sx0;
    const r = bw * 0.012;
    ctx.fillStyle = '#4b4743'; rr(ctx, sx0, y1 - bh * 0.36, sw, bh * 0.26, r); ctx.fill();
    ctx.fillStyle = '#58534e'; rr(ctx, sx0 - bw * 0.015, y1 - bh * 0.14, sw + bw * 0.03, bh * 0.2, r); ctx.fill();
    ctx.fillStyle = '#423e3a';
    rr(ctx, sx0 - bw * 0.03, y1 - bh * 0.22, bw * 0.04, bh * 0.28, r); ctx.fill();
    rr(ctx, sx1 - bw * 0.01, y1 - bh * 0.22, bw * 0.04, bh * 0.28, r); ctx.fill();
    ctx.fillStyle = '#b08d57'; rr(ctx, sx0 + sw * 0.08, y1 - bh * 0.27, sw * 0.18, bh * 0.15, r); ctx.fill();
    ctx.fillStyle = '#d9cbb3'; rr(ctx, sx0 + sw * 0.72, y1 - bh * 0.27, sw * 0.18, bh * 0.15, r); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(sx0, y1 + bh * 0.06, sw, bh * 0.015);
    ctx.restore();
  }

  // plant
  a = it(0.5, 0.7);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha *= a;
    const px = x0 + bw * 0.535, py = y1 + bh * 0.05;
    ctx.fillStyle = '#d9cbb3'; rr(ctx, px - bw * 0.022, py - bh * 0.1, bw * 0.044, bh * 0.1, 3); ctx.fill();
    ctx.fillStyle = '#56634c';
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI / 2 + (i - 3) * 0.32;
      const len = bh * (0.16 + hash(i, 2, 3) * 0.08) * easeOut(a);
      ctx.beginPath();
      ctx.ellipse(px + Math.cos(ang) * len * 0.5, py - bh * 0.1 + Math.sin(ang) * len * 0.5, len * 0.5, bw * 0.01, ang, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // coffee table
  a = it(0.25, 0.5);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, drop(a));
    const c = fpt(0.37, 0.28);
    const rx = bw * 0.13, ry = bw * 0.03;
    ctx.strokeStyle = '#2b2723'; ctx.lineWidth = Math.max(2, bw * 0.006);
    line(ctx, [c[0] - rx * 0.6, c[1]], [c[0] - rx * 0.6, c[1] + bh * 0.1]);
    line(ctx, [c[0] + rx * 0.6, c[1]], [c[0] + rx * 0.6, c[1] + bh * 0.1]);
    ctx.fillStyle = '#2b2723'; ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b08d57'; rr(ctx, c[0] - rx * 0.4, c[1] - ry * 1.6, rx * 0.25, ry * 1.2, 2); ctx.fill();
    ctx.fillStyle = '#efe8dc'; rr(ctx, c[0] + rx * 0.1, c[1] - ry * 0.9, rx * 0.35, ry * 0.5, 2); ctx.fill();
    ctx.restore();
  }

  // pendant lamp
  a = it(0.6, 0.85);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha *= a;
    const lx = fpt(0.37, 0.28)[0], ly = y0 + bh * 0.06 + drop(a) * -0.6;
    ctx.strokeStyle = '#2b2723'; ctx.lineWidth = 1.5;
    line(ctx, [lx, T], [lx, ly]);
    const on = it(0.85, 1);
    if (on > 0) {
      const gl = ctx.createRadialGradient(lx, ly + bh * 0.05, 0, lx, ly + bh * 0.05, bw * 0.45);
      gl.addColorStop(0, `rgba(255,214,150,${0.45 * on})`);
      gl.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = gl; ctx.fillRect(lx - bw * 0.45, ly - bw * 0.4, bw * 0.9, bw * 0.9);
    }
    ctx.fillStyle = '#b08d57';
    ctx.beginPath(); ctx.ellipse(lx, ly + bh * 0.04, bw * 0.05, bh * 0.045, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = `rgba(255,236,200,${0.3 + 0.7 * on})`;
    ctx.beginPath(); ctx.ellipse(lx, ly + bh * 0.04, bw * 0.05, bh * 0.012, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawInterior(ctx, w, h, p) {
  const ip = range(p, 0.5, 0.62);
  const oldA = range(p, 0.63, 0.67);
  const wipe = ease(range(p, 0.67, 0.79));
  const enter = easeOut(range(p, 0.48, 0.57));
  const exit = ease(range(p, 0.79, 0.86));
  const sc = mix(1.3, 1, enter) * mix(1, 1.05, range(p, 0.57, 0.79)) * mix(1, 0.55, exit);

  ctx.save();
  ctx.translate(w / 2, h * 0.47);
  ctx.scale(sc, sc);
  ctx.translate(-w / 2, -h * 0.47);

  drawRoom(ctx, w, h, true, ip);
  if (oldA > 0 && wipe < 1) {
    const wx = wipe * w;
    ctx.save();
    ctx.globalAlpha *= oldA;
    ctx.beginPath(); ctx.rect(wx, -h, w * 2, h * 3); ctx.clip();
    drawRoom(ctx, w, h, false, 0);
    ctx.restore();
    if (wipe > 0) {
      ctx.save();
      ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 2;
      line(ctx, [wx, -h], [wx, h * 2]);
      ctx.fillStyle = '#c9a46a';
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'right'; ctx.fillText('AFTER', wx - 12, h * 0.9);
      ctx.textAlign = 'left'; ctx.fillText('BEFORE', wx + 12, h * 0.9);
      ctx.restore();
    }
  }
  ctx.restore();
}

/* ================= MAIN ================= */
export function createPlaceholder() {
  return function render(ctx, w, h, p) {
    const mobile = w < 700;
    const interiorA = range(p, 0.48, 0.53) * (1 - range(p, 0.79, 0.85));
    if (interiorA < 1) drawExterior(ctx, w, h, p, mobile);
    if (interiorA > 0) {
      ctx.save();
      ctx.globalAlpha = interiorA;
      drawInterior(ctx, w, h, p);
      // evening mood + a soft scrim on the side the chapter text sits on
      ctx.fillStyle = 'rgba(12,11,10,.22)';
      ctx.fillRect(0, 0, w, h);
      if (!mobile) {
        const left = 1 - range(p, 0.62, 0.66);
        const sideA = 0.7;
        const gl = ctx.createLinearGradient(0, 0, w * 0.55, 0);
        gl.addColorStop(0, `rgba(12,11,10,${sideA * left})`);
        gl.addColorStop(1, 'rgba(12,11,10,0)');
        ctx.fillStyle = gl; ctx.fillRect(0, 0, w, h);
        const gr = ctx.createLinearGradient(w, 0, w * 0.45, 0);
        gr.addColorStop(0, `rgba(12,11,10,${sideA * (1 - left)})`);
        gr.addColorStop(1, 'rgba(12,11,10,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }
    // dip-to-dark during the fly-in / fly-out so the crossfade reads as a cut
    const dip = Math.max(1 - Math.abs(p - 0.49) / 0.03, 1 - Math.abs(p - 0.82) / 0.03, 0);
    if (dip > 0) {
      ctx.fillStyle = `rgba(14,13,12,${0.92 * ease(dip)})`;
      ctx.fillRect(0, 0, w, h);
    }
    // vignette
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  };
}
