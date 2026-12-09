/**
 * Procedural placeholder "film" — one continuous walkthrough, driven by scroll progress p (0..1):
 *
 *   0.00–0.45  Development: site plan → structure rises → facade → neighbourhood (orbiting camera)
 *   0.45–0.55  Camera lines up with the entrance, the glass doors slide open, we glide inside
 *   0.55–0.76  Walk room to room: foyer → living → dining & kitchen → master suite
 *   0.76–0.84  The suite is renovated (before → after wipe)
 *   0.84–1.00  Golden hour in the finished suite
 *
 * Rooms share the frame aspect A with their doorway, so each room sits inside the previous
 * room's opening and the walk is a seamless zoom (no cuts). The entrance door has the same
 * aspect, so the exterior hands over to the foyer seamlessly too.
 * Swapped out automatically once real frames exist in /public/frames (see film.js).
 */

const A = 1.5; // frame aspect shared by entrance + room openings
const FOCAL = 1.2;
const NEAR = 0.05;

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
  const X = rgb(a), Y = rgb(b);
  return `rgb(${X.map((v, i) => Math.round(mix(v, Y[i], t))).join(',')})`;
};
const shade = (h, f) => `rgb(${rgb(h).map((v) => Math.min(255, Math.round(v * f))).join(',')})`;
const hash = (a, b, c) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ================= 3D CAMERA (exterior) ================= */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function makeCam(pos, dir, sx, sy) {
  const f = norm(dir), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  return {
    pos,
    toCam: (q) => { const v = sub(q, pos); return [dot(v, r), dot(v, u), dot(v, f)]; },
    proj: (c) => [sx + (FOCAL * c[0]) / c[2], sy - (FOCAL * c[1]) / c[2]],
  };
}

function clipNear(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ai = a[2] >= NEAR, bi = b[2] >= NEAR;
    if (ai) out.push(a);
    if (ai !== bi) {
      const t = (NEAR - a[2]) / (b[2] - a[2]);
      out.push([mix(a[0], b[0], t), mix(a[1], b[1], t), NEAR]);
    }
  }
  return out;
}
function path3(ctx, cam, pts) {
  const c = clipNear(pts.map(cam.toCam));
  if (c.length < 3) return false;
  ctx.beginPath();
  c.forEach((q, i) => { const s = cam.proj(q); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
  ctx.closePath();
  return true;
}
function fill3(ctx, cam, pts, col) {
  if (path3(ctx, cam, pts)) { ctx.fillStyle = col; ctx.fill(); }
}
function line3(ctx, cam, a, b) {
  let p = cam.toCam(a), q = cam.toCam(b);
  if (p[2] < NEAR && q[2] < NEAR) return;
  if (p[2] < NEAR) { const t = (NEAR - p[2]) / (q[2] - p[2]); p = [mix(p[0], q[0], t), mix(p[1], q[1], t), NEAR]; }
  if (q[2] < NEAR) { const t = (NEAR - q[2]) / (p[2] - q[2]); q = [mix(q[0], p[0], t), mix(q[1], p[1], t), NEAR]; }
  const s = cam.proj(p), e = cam.proj(q);
  ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
}

/** Box with face culling + soft directional shading (light from front-left-top). */
function box3(ctx, cam, x0, y0, z0, x1, y1, z1, col, lw) {
  const P = cam.pos, F = [];
  if (P[1] > y1) F.push([[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 1.05]);
  if (P[1] < y0) F.push([[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0.72]);
  if (P[2] > z1) F.push([[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0.97]);
  if (P[2] < z0) F.push([[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], 0.8]);
  if (P[0] > x1) F.push([[[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], 0.86]);
  if (P[0] < x0) F.push([[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 0.92]);
  ctx.strokeStyle = 'rgba(80,62,40,.14)';
  ctx.lineWidth = lw;
  for (const [pts, k] of F) {
    if (!path3(ctx, cam, pts)) continue;
    ctx.fillStyle = shade(col, k);
    ctx.fill();
    ctx.stroke();
  }
}

/** Visible vertical faces of a box, as (origin, axis) frames for placing windows. */
function vfaces(cam, b) {
  const P = cam.pos, out = [];
  if (P[2] > b.z1) out.push({ o: [b.x0, 0, b.z1], U: [b.x1 - b.x0, 0, 0], len: b.x1 - b.x0, tag: 'front' });
  if (P[0] > b.x1) out.push({ o: [b.x1, 0, b.z1], U: [0, 0, b.z0 - b.z1], len: b.z1 - b.z0, tag: 'right' });
  if (P[0] < b.x0) out.push({ o: [b.x0, 0, b.z0], U: [0, 0, b.z1 - b.z0], len: b.z1 - b.z0, tag: 'left' });
  return out;
}
const fpt = (F, u, y) => [F.o[0] + F.U[0] * u, y, F.o[2] + F.U[2] * u];
const GLASS = { front: '#a9b4ba', right: '#94a1a9', left: '#b5bfc4' };

function windowRow(ctx, cam, F, y0, y1, n, gap, lw) {
  for (let i = 0; i < n; i++) {
    const u0 = (i + gap) / n, u1 = (i + 1 - gap) / n;
    const q = [fpt(F, u0, y1), fpt(F, u1, y1), fpt(F, u1, y0), fpt(F, u0, y0)];
    if (!path3(ctx, cam, q)) continue;
    ctx.fillStyle = GLASS[F.tag];
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,92,52,.35)';
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/* ================= SCENE ================= */
const BW = 6, BD = 10, N = 6, FH = 3.2, SLAB = 0.3, H = N * FH;
const DOOR = { x0: -1.8, x1: 1.8, y0: 0, y1: 2.4 }; // 3.6 × 2.4 → aspect A
const EYE = 1.2;
const DEND = (FOCAL * (DOOR.x1 - DOOR.x0)) / A; // camera distance where the door fills the frame

const SIBLINGS = [
  { x0: -32, x1: -20, z0: -30, z1: -20, n: 4, t0: 0.31 },
  { x0: -14, x1: -4, z0: -44, z1: -34, n: 5, t0: 0.335 },
];
const TREES = [[-9, 4], [9.5, 5], [-12, -8], [13, -12], [-15.5, 1], [16, -3], [-8, -16], [9, -19]];

const PLAN = [
  [-6, 0, 6, 0], [6, 0, 6, -10], [6, -10, -6, -10], [-6, -10, -6, 0],
  [-2, -10, -2, -4], [2, -6, 2, 0], [-6, -5, 2, -5], [2, -7, 6, -7],
];

// camera keys: [p, position, look-at target, screen shift x (desktop), shift y]
const KEYS = [
  [0.0, [26, 30, 44], [0, 3, -5], 0.22, -0.02],
  [0.12, [32, 22, 36], [0, 5, -5], 0.22, 0],
  [0.27, [18, 15, 46], [0, 7, -5], 0.2, 0],
  [0.33, [-18, 12, 44], [0, 7, -5], -0.22, 0],
  [0.45, [-6, 8, 52], [0, 7, -5], -0.18, 0],
];
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

function splineCam(p, mobile) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
  const t = range(p, k1[0], k2[0]);
  const v = (j, c) => cr(k0[j][c], k1[j][c], k2[j][c], k3[j][c], t);
  let pos = [v(1, 0), v(1, 1), v(1, 2)];
  const tgt = [v(2, 0), v(2, 1), v(2, 2)];
  if (mobile) pos = lerp3(tgt, pos, 1.3);
  const sx = mobile ? 0 : cr(k0[3], k1[3], k2[3], k3[3], t);
  const sy = mobile ? -0.1 : cr(k0[4], k1[4], k2[4], k3[4], t);
  return { pos, dir: sub(tgt, pos), sx, sy };
}

function cameraAt(p, mobile) {
  if (p <= 0.45) return splineCam(p, mobile);
  // approach: level the camera, align with the entrance, glide in (exponential = constant feel)
  const s = splineCam(0.45, mobile);
  const a = ease(range(p, 0.45, 0.5));
  const k = ease(range(p, 0.45, 0.55));
  const pos = [
    mix(s.pos[0], 0, a),
    mix(s.pos[1], EYE, ease(range(p, 0.45, 0.51))),
    s.pos[2] * Math.pow(DEND / s.pos[2], k),
  ];
  const dir = a >= 1 ? [0, 0, -1] : lerp3(norm(s.dir), [0, 0, -1], a);
  return { pos, dir, sx: mix(s.sx, 0, a), sy: mix(s.sy, 0, a) };
}

/* ================= EXTERIOR ================= */
function drawExterior(ctx, p, mobile, unit) {
  const c = cameraAt(p, mobile);
  const cam = makeCam(c.pos, c.dir, c.sx, c.sy);
  const lw = 1 / unit;

  // ground (gives a soft horizon when the camera levels out)
  fill3(ctx, cam, [[-400, 0, -400], [400, 0, -400], [400, 0, 60], [-400, 0, 60]], '#ece6db');
  // site plot
  fill3(ctx, cam, [[-18, 0, -24], [18, 0, -24], [18, 0, 14], [-18, 0, 14]], '#e6dfd2');

  // landscaping (development phase)
  const land = range(p, 0.32, 0.42);
  if (land > 0) {
    ctx.save();
    ctx.globalAlpha = land;
    fill3(ctx, cam, [[-17, 0, 1.5], [-2.6, 0, 1.5], [-2.6, 0, 13], [-17, 0, 13]], '#dfe2d1');
    fill3(ctx, cam, [[2.6, 0, 1.5], [17, 0, 1.5], [17, 0, 13], [2.6, 0, 13]], '#dfe2d1');
    fill3(ctx, cam, [[-2.2, 0, 0], [2.2, 0, 0], [2.2, 0, 14], [-2.2, 0, 14]], '#efe9df');
    ctx.restore();
  }

  // survey grid
  const gridA = 1 - range(p, 0.18, 0.34);
  if (gridA > 0.01) {
    ctx.strokeStyle = `rgba(160,124,69,${0.16 * gridA})`;
    ctx.lineWidth = lw;
    for (let x = -18; x <= 18; x += 2) line3(ctx, cam, [x, 0, -24], [x, 0, 14]);
    for (let z = -24; z <= 14; z += 2) line3(ctx, cam, [-18, 0, z], [18, 0, z]);
  }

  // building shadow
  const built = clamp(range(p, 0.11, 0.3) * H, 0, H);
  if (built > 0) {
    const ox = 0.45 * built, oz = -0.5 * built;
    ctx.save();
    ctx.globalAlpha = 0.09;
    fill3(ctx, cam, [[-6, 0, 0], [6, 0, 0], [6 + ox, 0, oz], [6 + ox, 0, -10 + oz], [-6 + ox, 0, -10 + oz], [-6, 0, -10]], '#5a4630');
    ctx.restore();
  }

  // site plan drawing itself
  const planA = 1 - range(p, 0.2, 0.3);
  if (planA > 0.01) {
    const drawT = 0.6 + 0.4 * range(p, 0, 0.06);
    ctx.save();
    ctx.globalAlpha = planA;
    ctx.strokeStyle = '#a07c45';
    ctx.lineWidth = 1.6 * lw;
    PLAN.forEach(([x0, z0, x1, z1], i) => {
      const t = clamp(drawT * PLAN.length - i);
      if (t > 0) line3(ctx, cam, [x0, 0.02, z0], [mix(x0, x1, t), 0.02, mix(z0, z1, t)]);
    });
    ctx.setLineDash([4 * lw, 5 * lw]);
    line3(ctx, cam, [0, 0.02, 0.4], [0, 0.02, 4]);
    ctx.restore();
  }

  // ghost massing (dashed outline of what's coming)
  const ghostA = 0.6 * (1 - range(p, 0.16, 0.3));
  if (ghostA > 0.01) {
    ctx.save();
    ctx.globalAlpha = ghostA;
    ctx.strokeStyle = '#a07c45';
    ctx.lineWidth = lw;
    ctx.setLineDash([4 * lw, 5 * lw]);
    const cs = [[-6, -10], [6, -10], [6, 0], [-6, 0]];
    cs.forEach(([x, z], i) => {
      const [x2, z2] = cs[(i + 1) % 4];
      line3(ctx, cam, [x, 0, z], [x, H, z]);
      line3(ctx, cam, [x, H, z], [x2, H, z2]);
    });
    for (let f = 1; f < N; f++) {
      line3(ctx, cam, [-6, f * FH, 0], [6, f * FH, 0]);
      line3(ctx, cam, [6, f * FH, 0], [6, f * FH, -10]);
    }
    ctx.restore();
  }

  // objects, painter-sorted far → near
  const objs = [];
  const d2 = (q) => { const v = sub(q, cam.pos); return dot(v, v); };
  objs.push({ d: d2([0, H / 2, -5]), draw: () => drawBuilding(ctx, cam, p, lw, unit) });
  SIBLINGS.forEach((s) => objs.push({ d: d2([(s.x0 + s.x1) / 2, 6, (s.z0 + s.z1) / 2]), draw: () => drawSibling(ctx, cam, p, s, lw) }));
  TREES.forEach(([x, z], i) => objs.push({ d: d2([x, 2, z]), draw: () => drawTree(ctx, cam, x, z, easeOut(range(p, 0.33 + (i % 5) * 0.012, 0.38 + (i % 5) * 0.012))) }));
  objs.sort((a, b) => b.d - a.d).forEach((o) => o.draw());
}

function drawTree(ctx, cam, x, z, s) {
  if (s <= 0) return;
  const c = cam.toCam([x, 2.4 * s + 0.3, z]);
  const b = cam.toCam([x, 0, z]);
  if (c[2] < 0.8 || b[2] < 0.8) return;
  const top = cam.proj(c), base = cam.proj(b);
  ctx.strokeStyle = '#8f7f6a';
  ctx.lineWidth = (FOCAL * 0.2) / c[2];
  ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
  const R = (FOCAL * 1.35 * s) / c[2];
  ctx.fillStyle = '#a8b398';
  ctx.beginPath(); ctx.arc(top[0], top[1], R, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.26)';
  ctx.beginPath(); ctx.arc(top[0] - R * 0.3, top[1] - R * 0.3, R * 0.45, 0, Math.PI * 2); ctx.fill();
}

function drawSibling(ctx, cam, p, s, lw) {
  const rise = easeOut(range(p, s.t0, s.t0 + 0.07));
  if (rise <= 0) return;
  const h = s.n * FH * rise;
  box3(ctx, cam, s.x0, 0, s.z0, s.x1, h, s.z1, '#ede7dd', lw);
  const b = { x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1 };
  for (const F of vfaces(cam, b)) {
    for (let f = 0; f < s.n; f++) {
      const y0 = f * FH + 0.6, y1 = f * FH + 2.5;
      if (y1 > h) break;
      windowRow(ctx, cam, F, y0, y1, Math.max(2, Math.round(F.len / 2)), 0.14, lw);
    }
  }
}

function drawBuilding(ctx, cam, p, lw, unit) {
  const fp = range(p, 0.11, 0.3) * N; // structure
  const fc = range(p, 0.17, 0.36) * N; // facade
  const fA = range(p, 0.08, 0.12);
  if (fA > 0) box3(ctx, cam, -6.6, -0.01, -10.6, 6.6, 0.18 * easeOut(fA), 0, '#cbc3b5', lw);

  const units = [];
  for (let f = 0; f < N; f++) {
    units.push({ y: f * FH + (FH - SLAB) / 2, draw: () => floorBody(f) });
    units.push({ y: f * FH + FH - SLAB / 2, draw: () => slab(f) });
  }
  units.push({ y: H + 1, draw: roof });
  // stack painter: farthest (vertically) from the eye first
  units.sort((a, b) => Math.abs(b.y - cam.pos[1]) - Math.abs(a.y - cam.pos[1])).forEach((u) => u.draw());

  function floorBody(f) {
    const b = clamp(fp - f);
    if (b <= 0) return;
    const wa = clamp(fc - f);
    const z0 = f * FH;
    if (wa < 1) {
      const ch = (FH - SLAB) * easeOut(b);
      ctx.save();
      ctx.globalAlpha = clamp(b * 4);
      const cols = [];
      for (const x of [-5.6, 0, 5.6]) for (const z of [-9.6, -5, -0.4]) cols.push([x, z]);
      cols
        .sort((a, c) => {
          const da = sub([a[0], 0, a[1]], cam.pos), dc = sub([c[0], 0, c[1]], cam.pos);
          return dot(dc, dc) - dot(da, da);
        })
        .forEach(([x, z]) => box3(ctx, cam, x - 0.25, z0, z - 0.25, x + 0.25, z0 + ch, z + 0.25, '#cfc8bb', lw));
      ctx.restore();
    }
    if (wa <= 0) return;
    const top = z0 + (FH - SLAB) * easeOut(wa);
    const wb = { x0: -5.9, x1: 5.9, z0: -9.9, z1: 0 };
    box3(ctx, cam, wb.x0, z0, wb.z0, wb.x1, top, wb.z1, '#f2ede4', lw);
    const winA = range(wa, 0.7, 1);
    if (winA <= 0) return;
    ctx.save();
    ctx.globalAlpha = winA;
    for (const F of vfaces(cam, wb)) {
      if (f === 0 && F.tag === 'front') {
        // lobby glazing either side of the entrance, warm once the lights come on
        const warm = range(p, 0.4, 0.47);
        for (const [a, c] of [[-5.4, -2.3], [2.3, 5.4]]) {
          const q = [[a, 2.75, 0], [c, 2.75, 0], [c, 0.25, 0], [a, 0.25, 0]];
          fill3(ctx, cam, q, GLASS.front);
          if (warm > 0) { ctx.globalAlpha = winA * warm * 0.8; fill3(ctx, cam, q, '#ecd7b4'); ctx.globalAlpha = winA; }
          ctx.strokeStyle = 'rgba(120,92,52,.45)'; ctx.lineWidth = lw;
          if (path3(ctx, cam, q)) ctx.stroke();
        }
        continue;
      }
      windowRow(ctx, cam, F, z0 + 0.55, z0 + FH - SLAB - 0.35, Math.round(F.len / 2), 0.14, lw);
    }
    ctx.restore();
    if (f === 0 && cam.pos[2] > 0) entrance(winA);
  }

  function entrance(winA) {
    const q = [[DOOR.x0, DOOR.y1, 0], [DOOR.x1, DOOR.y1, 0], [DOOR.x1, DOOR.y0, 0], [DOOR.x0, DOOR.y0, 0]];
    ctx.save();
    ctx.globalAlpha = winA;
    if (path3(ctx, cam, q)) {
      ctx.clip();
      fill3(ctx, cam, q, '#e6d6bb');
      // the foyer, seen through the door (exact once the camera is level and square to the facade)
      const inA = range(p, 0.5, 0.52);
      if (inA > 0) {
        const tl = cam.proj(cam.toCam([DOOR.x0, DOOR.y1, 0]));
        const br = cam.proj(cam.toCam([DOOR.x1, DOOR.y0, 0]));
        const k = (br[0] - tl[0]) / A;
        ctx.save();
        ctx.globalAlpha = winA * inA;
        ctx.translate((tl[0] + br[0]) / 2, (tl[1] + br[1]) / 2);
        ctx.scale(k, k);
        drawRoomRec(ctx, 0, 2, 1 / (unit * k), p, false, 1);
        ctx.restore();
      }
      // sliding glass panels
      const sl = ease(range(p, 0.505, 0.545)) * 1.8;
      for (const [a, b] of [[DOOR.x0 - sl, -sl], [sl, DOOR.x1 + sl]]) {
        const pq = [[a, DOOR.y1, 0], [b, DOOR.y1, 0], [b, DOOR.y0, 0], [a, DOOR.y0, 0]];
        fill3(ctx, cam, pq, 'rgba(206,216,221,.55)');
        ctx.strokeStyle = '#7d6240'; ctx.lineWidth = 2 * lw;
        if (path3(ctx, cam, pq)) ctx.stroke();
      }
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = winA;
    // bronze surround + canopy (all outside the door rectangle)
    box3(ctx, cam, -1.92, 0, 0, -1.8, 2.52, 0.06, '#9a7a4c', lw);
    box3(ctx, cam, 1.8, 0, 0, 1.92, 2.52, 0.06, '#9a7a4c', lw);
    box3(ctx, cam, -1.92, 2.4, 0, 1.92, 2.52, 0.06, '#9a7a4c', lw);
    box3(ctx, cam, -3, 2.85, 0, 3, 3, 1.6, '#e9e3d8', lw);
    ctx.restore();
  }

  function slab(f) {
    const sA = range(clamp(fp - f), 0.7, 1);
    if (sA <= 0) return;
    const dz = (1 - easeOut(sA)) * 1.2;
    const y1 = f * FH + FH + dz;
    ctx.save();
    ctx.globalAlpha = sA;
    box3(ctx, cam, -6.3, y1 - SLAB, -10.3, 6.3, y1, 0.3, '#d9d2c6', lw);
    ctx.restore();
  }

  function roof() {
    const rA = range(p, 0.33, 0.37);
    if (rA <= 0) return;
    ctx.save();
    ctx.globalAlpha = rA;
    box3(ctx, cam, -6.3, H, -10.3, 6.3, H + 0.5, 0.3, '#ebe5da', lw);
    const ph = H + 0.5 + 2.6 * easeOut(rA);
    box3(ctx, cam, 0.5, H + 0.5, -8, 5, ph, -3.5, '#efe9df', lw);
    const pb = { x0: 0.5, x1: 5, z0: -8, z1: -3.5 };
    for (const F of vfaces(cam, pb)) windowRow(ctx, cam, F, H + 0.9, ph - 0.4, 3, 0.08, lw);
    ctx.restore();
  }
}

/* ================= INTERIORS ================= */
// Room space: x ∈ ±0.75, y ∈ [-0.5 ceiling, 0.5 floor] (down = +), z from 1 (frame) to ZB (back wall).
const ZB = 2.3, ZP = 2.4; // back wall, far edge of the opening (portal plane)
const OPEN_H = 0.8; // opening height (floor up); width = OPEN_H * A = 1.2
const RP = (x, y, z) => [x / z, y / z];

const ROOMS = [
  { ox: 0, floor: 'tile', col: { ceil: '#f7f4ee', wallL: '#ece6db', wallR: '#e5ded2', back: '#f0eae0', floor: '#e3dacb' } },
  { ox: 0.12, floor: 'wood', col: { ceil: '#f7f4ee', wallL: '#efe9df', wallR: '#e7e0d4', back: '#f2ece3', floor: '#c9a77c' } },
  { ox: -0.12, floor: 'wood', col: { ceil: '#f7f4ee', wallL: '#ede7dc', wallR: '#e6dfd2', back: '#efe9de', floor: '#d2b48b' } },
  { ox: null, floor: 'wood', col: { ceil: '#f6f2ec', wallL: '#ece5da', wallR: '#e5ddd0', back: '#efe8dd', floor: '#bf9b70' } },
];
const OLD = { ceil: '#c9c5bd', wallL: '#bdb8af', wallR: '#b2ada4', back: '#c2bdb4', floor: '#a39c90' };
const openCenter = (ox) => [ox / ZP, (0.5 - OPEN_H / 2) / ZP];

function qpath(ctx, pts) {
  ctx.beginPath();
  pts.forEach((q, i) => { const s = RP(q[0], q[1], q[2]); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
  ctx.closePath();
}
function fq(ctx, pts, col) { qpath(ctx, pts); ctx.fillStyle = col; ctx.fill(); }
function sq(ctx, pts, col, w) { qpath(ctx, pts); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
function rl(ctx, a, b, col, w) {
  const s = RP(a[0], a[1], a[2]), e = RP(b[0], b[1], b[2]);
  ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]);
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
}
/** Furniture box: y0 = top (smaller y), y1 = bottom. */
function rb(ctx, x0, x1, y0, y1, z0, z1, col) {
  if (y0 > 0) fq(ctx, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], shade(col, 1.07));
  if (y1 < 0) fq(ctx, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], shade(col, 0.8));
  if (x0 > 0) fq(ctx, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], shade(col, 0.86));
  if (x1 < 0) fq(ctx, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], shade(col, 0.9));
  fq(ctx, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], col);
}
function glow(ctx, x, y, z, r, c, a) {
  if (a <= 0) return;
  const [sx, sy] = RP(x, y, z), R = r / z;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
  g.addColorStop(0, `rgba(${c},${a})`);
  g.addColorStop(1, `rgba(${c},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
}
function pendant(ctx, x, y, z, lw, on) {
  rl(ctx, [x, -0.5, z], [x, y, z], '#2b2723', lw);
  glow(ctx, x, y + 0.08, z, 0.4, '255,214,150', 0.3 * on);
  const [sx, sy] = RP(x, y, z), rw = 0.05 / z, rh = 0.045 / z;
  ctx.fillStyle = '#a07c45';
  ctx.beginPath(); ctx.ellipse(sx, sy + rh, rw, rh, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = `rgba(255,236,200,${0.5 + 0.5 * on})`;
  ctx.beginPath(); ctx.ellipse(sx, sy + rh, rw, rh * 0.25, 0, 0, Math.PI * 2); ctx.fill();
}
function wallDisc(ctx, x, cy, cz, r) {
  const pts = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; pts.push([x, cy + r * Math.sin(a), cz + r * Math.cos(a)]); }
  qpath(ctx, pts);
}
function plant(ctx, x, z) {
  rb(ctx, x - 0.05, x + 0.05, 0.38, 0.5, z - 0.05, z + 0.05, '#e3d8c6');
  const [px, py] = RP(x, 0.38, z);
  for (let i = 0; i < 9; i++) {
    const ang = -Math.PI / 2 + (i - 4) * 0.28;
    const len = (0.13 + hash(i, x, z) * 0.08) / z;
    ctx.fillStyle = i % 2 ? '#6f7d62' : '#87957a';
    ctx.beginPath();
    ctx.ellipse(px + Math.cos(ang) * len * 0.5, py + Math.sin(ang) * len * 0.5, len * 0.5, 0.012 / z, ang, 0, Math.PI * 2);
    ctx.fill();
  }
}

function sideWindow(ctx, side, z0, z1, y0, y1, lw, gold = 0, old = false) {
  const x = side * 0.749;
  const pts = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
  const top = RP(x, y0, z0)[1], bot = RP(x, y1, z0)[1];
  const g = ctx.createLinearGradient(0, top, 0, bot);
  if (old) { g.addColorStop(0, '#a3a7a9'); g.addColorStop(1, '#bcb9b1'); }
  else { g.addColorStop(0, mixHex('#c6d4de', '#efb97f', gold)); g.addColorStop(1, mixHex('#f2ece2', '#f9dcb0', gold)); }
  fq(ctx, pts, g);
  ctx.save();
  qpath(ctx, pts); ctx.clip();
  const sky = old ? 'rgba(80,80,80,.16)' : gold > 0 ? `rgba(150,104,70,${0.16 + 0.12 * gold})` : 'rgba(110,122,132,.2)';
  for (let k = 0; k < 7; k++) {
    const za = mix(z0, z1, k / 7), zb = mix(z0, z1, (k + 0.78) / 7), yt = mix(y1, y0, 0.12 + hash(k, side, 3) * 0.3);
    fq(ctx, [[x, yt, za], [x, yt, zb], [x, y1, zb], [x, y1, za]], sky);
  }
  ctx.restore();
  const fc = old ? '#5a5753' : '#2b2723';
  sq(ctx, pts, fc, lw * 2.5);
  const zm = (z0 + z1) / 2;
  rl(ctx, [x, y0, zm], [x, y1, zm], fc, lw * 1.6);
  if (old) {
    for (let k = 1; k < 6; k++) rl(ctx, [x, y0, mix(z0, z1, k / 6)], [x, y1, mix(z0, z1, k / 6)], 'rgba(60,58,55,.6)', lw);
    for (let k = 1; k < 4; k++) rl(ctx, [x, mix(y0, y1, k / 4), z0], [x, mix(y0, y1, k / 4), z1], 'rgba(60,58,55,.6)', lw);
  }
  // sill
  rl(ctx, [x, y1, z0], [x, y1, z1], old ? '#8d8984' : '#d8ccb8', lw * 4);
}
function lightPatch(ctx, side, z0, z1, c, a) {
  const x = side * 0.75, xi = side * 0.12;
  fq(ctx, [[x, 0.5, z0], [x, 0.5, z1], [xi, 0.5, Math.max(1.02, z1 - 0.3)], [xi, 0.5, Math.max(1.02, z0 - 0.3)]], `rgba(${c},${a})`);
}

function shell(ctx, R, col, old, lw) {
  const z = ZB;
  fq(ctx, [[-0.75, -0.5, 1], [0.75, -0.5, 1], [0.75, -0.5, z], [-0.75, -0.5, z]], col.ceil);
  fq(ctx, [[-0.75, 0.5, 1], [0.75, 0.5, 1], [0.75, 0.5, z], [-0.75, 0.5, z]], col.floor);
  fq(ctx, [[-0.75, -0.5, 1], [-0.75, -0.5, z], [-0.75, 0.5, z], [-0.75, 0.5, 1]], col.wallL);
  fq(ctx, [[0.75, -0.5, 1], [0.75, -0.5, z], [0.75, 0.5, z], [0.75, 0.5, 1]], col.wallR);
  ctx.fillStyle = col.back;
  ctx.fillRect(-0.75 / z, -0.5 / z, 1.5 / z, 1 / z);

  // floor finish
  if (old) {
    for (const [u, d, r] of [[-0.4, 1.5, 0.18], [0.3, 1.9, 0.14], [0.1, 1.25, 0.22]]) glow(ctx, u, 0.5, d, r, '60,56,50', 0.18);
  } else if (R.floor === 'wood') {
    for (let k = 0; k <= 12; k++) {
      const x = -0.75 + k * 0.125;
      rl(ctx, [x, 0.5, 1], [x, 0.5, z], 'rgba(90,60,30,.13)', lw);
      if (k < 12) { const jz = 1.1 + hash(k, 7, 1) * 1.1; rl(ctx, [x, 0.5, jz], [x + 0.125, 0.5, jz], 'rgba(90,60,30,.1)', lw); }
    }
  } else {
    for (let k = 1; k < 4; k++) rl(ctx, [-0.75 + k * 0.375, 0.5, 1], [-0.75 + k * 0.375, 0.5, z], 'rgba(120,100,70,.14)', lw);
    for (const d of [1.35, 1.75, 2.15]) rl(ctx, [-0.75, 0.5, d], [0.75, 0.5, d], 'rgba(120,100,70,.14)', lw);
  }
  // depth shading on the floor
  const fy0 = 0.5 / z;
  const fg = ctx.createLinearGradient(0, fy0, 0, 0.5);
  fg.addColorStop(0, 'rgba(255,255,255,.1)');
  fg.addColorStop(1, 'rgba(60,40,20,.08)');
  fq(ctx, [[-0.75, 0.5, 1], [0.75, 0.5, 1], [0.75, 0.5, z], [-0.75, 0.5, z]], fg);

  // edges + skirting
  const edge = old ? 'rgba(40,38,35,.2)' : 'rgba(80,62,40,.12)';
  for (const sx of [-0.75, 0.75]) {
    rl(ctx, [sx, -0.5, 1], [sx, -0.5, z], edge, lw);
    rl(ctx, [sx, 0.5, 1], [sx, 0.5, z], old ? edge : 'rgba(160,140,110,.5)', lw * 3);
  }
  ctx.strokeStyle = edge; ctx.lineWidth = lw;
  ctx.strokeRect(-0.75 / z, -0.5 / z, 1.5 / z, 1 / z);

  if (!old) {
    // recessed cove + downlights
    const cv = [[-0.6, -0.5, 1.12], [0.6, -0.5, 1.12], [0.6, -0.5, z - 0.12], [-0.6, -0.5, z - 0.12]];
    fq(ctx, cv, '#fbf9f5');
    sq(ctx, cv, 'rgba(226,190,135,.6)', lw * 3);
    for (const [x, d] of [[-0.42, 1.4], [0.42, 1.4], [-0.42, 1.95], [0.42, 1.95]]) {
      const [sx, sy] = RP(x, -0.5, d);
      ctx.fillStyle = '#efe2c8';
      ctx.beginPath(); ctx.ellipse(sx, sy, 0.02 / d, 0.006 / d, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function portal(ctx, ox, col, lw) {
  const xl = ox - (OPEN_H * A) / 2, xr = ox + (OPEN_H * A) / 2, yt = 0.5 - OPEN_H, yb = 0.5;
  fq(ctx, [[xl, yt, ZB], [xl, yt, ZP], [xl, yb, ZP], [xl, yb, ZB]], shade(col.back, 0.9));
  fq(ctx, [[xr, yt, ZB], [xr, yt, ZP], [xr, yb, ZP], [xr, yb, ZB]], shade(col.back, 0.85));
  fq(ctx, [[xl, yt, ZB], [xr, yt, ZB], [xr, yt, ZP], [xl, yt, ZP]], shade(col.back, 0.8));
  fq(ctx, [[xl, yb, ZB], [xr, yb, ZB], [xr, yb, ZP], [xl, yb, ZP]], '#d9cfbf');
  sq(ctx, [[xl, yt, ZB], [xr, yt, ZB], [xr, yb, ZB], [xl, yb, ZB]], '#a07c45', lw * 1.5);
  return [xl / ZP, yt / ZP, xr / ZP, yb / ZP];
}

/**
 * Draw room i in its own frame (frame = [-A/2, A/2] × [-0.5, 0.5]); its opening shows room i+1.
 * fa fades this room's furniture (used as the camera walks past it into the next room).
 */
function drawRoomRec(ctx, i, depth, lw, p, old, fa) {
  const R = ROOMS[i];
  const col = old ? OLD : R.col;
  shell(ctx, R, col, old, lw);
  if (R.ox !== null) {
    const [x0, y0, x1, y1] = portal(ctx, R.ox, col, lw);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    if (depth > 0) {
      ctx.translate((x0 + x1) / 2, (y0 + y1) / 2);
      ctx.scale((x1 - x0) / A, (x1 - x0) / A);
      drawRoomRec(ctx, i + 1, depth - 1, lw * (A / (x1 - x0)), p, i + 1 === 3 && wipeT(p) < 1, 1);
    } else {
      ctx.fillStyle = ROOMS[i + 1].col.back;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    ctx.restore();
  }
  if (fa <= 0) return;
  ctx.save();
  ctx.globalAlpha *= fa;
  FURN[i](ctx, lw, p, old);
  ctx.restore();
}

const FURN = [
  /* 0 — foyer */
  (ctx, lw) => {
    fq(ctx, [[-0.28, 0.5, 1.15], [0.28, 0.5, 1.15], [0.28, 0.5, 2.25], [-0.28, 0.5, 2.25]], '#d8cab2');
    sq(ctx, [[-0.25, 0.5, 1.19], [0.25, 0.5, 1.19], [0.25, 0.5, 2.21], [-0.25, 0.5, 2.21]], 'rgba(160,124,69,.6)', lw);
    // slatted timber wall (left)
    fq(ctx, [[-0.749, -0.42, 1.25], [-0.749, -0.42, 2.15], [-0.749, 0.48, 2.15], [-0.749, 0.48, 1.25]], '#c9a87d');
    for (let z = 1.25; z <= 2.15; z += 0.045) rl(ctx, [-0.749, -0.42, z], [-0.749, 0.48, z], 'rgba(90,62,32,.3)', lw);
    rb(ctx, -0.75, -0.58, 0.34, 0.42, 1.45, 1.95, '#2b2723');
    rb(ctx, -0.74, -0.59, 0.31, 0.34, 1.47, 1.93, '#e8dcc6');
    // round mirror + console (right)
    wallDisc(ctx, 0.749, -0.1, 1.72, 0.17);
    ctx.fillStyle = '#dfe4e5'; ctx.fill();
    ctx.strokeStyle = '#a07c45'; ctx.lineWidth = lw * 3; ctx.stroke();
    for (const z of [1.53, 1.92]) rb(ctx, 0.58, 0.6, 0.25, 0.5, z, z + 0.02, '#2b2723');
    rb(ctx, 0.56, 0.75, 0.22, 0.25, 1.5, 1.95, '#2b2723');
    rb(ctx, 0.62, 0.67, 0.12, 0.22, 1.62, 1.67, '#b08d57');
    plant(ctx, -0.6, 1.2);
    // ring chandelier
    const pts = [];
    for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; pts.push([0.16 * Math.cos(a), -0.26, 1.75 + 0.16 * Math.sin(a)]); }
    glow(ctx, 0, -0.2, 1.75, 0.5, '255,220,170', 0.3);
    rl(ctx, [0, -0.5, 1.75], [0, -0.26, 1.75], '#2b2723', lw);
    sq(ctx, pts, '#a07c45', lw * 3);
  },

  /* 1 — living room */
  (ctx, lw) => {
    sideWindow(ctx, 1, 1.25, 2.05, -0.34, 0.3, lw);
    lightPatch(ctx, 1, 1.25, 2.05, '255,244,225', 0.35);
    fq(ctx, [[0.745, -0.46, 1.12], [0.745, -0.46, 1.25], [0.745, 0.5, 1.25], [0.745, 0.5, 1.12]], '#e6ddcd');
    fq(ctx, [[0.745, -0.46, 2.05], [0.745, -0.46, 2.18], [0.745, 0.5, 2.18], [0.745, 0.5, 2.05]], '#e6ddcd');
    // artwork (left wall)
    const art = [[-0.749, -0.3, 1.45], [-0.749, -0.3, 1.95], [-0.749, -0.04, 1.95], [-0.749, -0.04, 1.45]];
    fq(ctx, art, '#f6f2ea');
    sq(ctx, art, '#2b2723', lw * 2.5);
    wallDisc(ctx, -0.749, -0.18, 1.75, 0.06); ctx.fillStyle = '#b08d57'; ctx.fill();
    fq(ctx, [[-0.749, -0.1, 1.55], [-0.749, -0.1, 1.8], [-0.749, -0.085, 1.8], [-0.749, -0.085, 1.55]], '#2b2723');
    // rug
    fq(ctx, [[-0.5, 0.5, 1.55], [0.3, 0.5, 1.55], [0.3, 0.5, 2.2], [-0.5, 0.5, 2.2]], '#ddd0ba');
    sq(ctx, [[-0.46, 0.5, 1.59], [0.26, 0.5, 1.59], [0.26, 0.5, 2.16], [-0.46, 0.5, 2.16]], 'rgba(160,124,69,.5)', lw);
    // floor lamp by the window
    glow(ctx, 0.6, -0.12, 2.18, 0.35, '255,220,170', 0.25);
    rl(ctx, [0.6, 0.5, 2.18], [0.6, -0.1, 2.18], '#2b2723', lw * 1.5);
    rb(ctx, 0.55, 0.65, -0.2, -0.08, 2.13, 2.23, '#efe3cc');
    // low sofa (left)
    rb(ctx, -0.75, -0.47, 0.3, 0.5, 2.12, 2.2, '#6a635b');
    rb(ctx, -0.75, -0.67, 0.2, 0.39, 1.6, 2.2, '#6a635b');
    rb(ctx, -0.75, -0.47, 0.39, 0.5, 1.6, 2.2, '#726b62');
    rb(ctx, -0.73, -0.48, 0.36, 0.39, 1.62, 2.16, '#7d766c');
    rb(ctx, -0.67, -0.62, 0.27, 0.36, 1.92, 2.02, '#e8dcc6');
    rb(ctx, -0.67, -0.62, 0.27, 0.36, 1.7, 1.8, '#b08d57');
    rb(ctx, -0.75, -0.47, 0.3, 0.5, 1.6, 1.66, '#6a635b');
    // lounge chair (right), facing the sofa
    rb(ctx, 0.36, 0.6, 0.31, 0.5, 1.86, 1.9, '#cbbca4');
    rb(ctx, 0.54, 0.6, 0.2, 0.5, 1.66, 1.9, '#cbbca4');
    rb(ctx, 0.36, 0.55, 0.37, 0.5, 1.68, 1.88, '#dacdb7');
    rb(ctx, 0.36, 0.6, 0.31, 0.5, 1.66, 1.7, '#cbbca4');
    // coffee table
    rb(ctx, -0.22, 0.04, 0.43, 0.5, 1.78, 1.95, '#3a342e');
    rb(ctx, -0.26, 0.08, 0.41, 0.43, 1.74, 1.99, '#2b2723');
    rb(ctx, -0.14, -0.07, 0.37, 0.41, 1.82, 1.88, '#b08d57');
    rb(ctx, -0.01, 0.06, 0.4, 0.41, 1.8, 1.9, '#efe8dc');
  },

  /* 2 — dining + kitchen */
  (ctx, lw) => {
    sideWindow(ctx, -1, 1.3, 2.0, -0.32, 0.25, lw);
    lightPatch(ctx, -1, 1.3, 2.0, '255,244,225', 0.32);
    // kitchen run (right)
    fq(ctx, [[0.749, -0.14, 1.15], [0.749, -0.14, 2.25], [0.749, 0.2, 2.25], [0.749, 0.2, 1.15]], '#d9ccb6');
    rb(ctx, 0.6, 0.75, -0.47, -0.14, 1.15, 2.25, '#ebe5da');
    rb(ctx, 0.5, 0.75, 0.2, 0.5, 1.15, 2.25, '#ebe5da');
    for (let k = 1; k < 5; k++) {
      const z = 1.15 + k * 0.22;
      rl(ctx, [0.5, 0.22, z], [0.5, 0.5, z], 'rgba(80,62,40,.25)', lw);
      rl(ctx, [0.6, -0.47, z], [0.6, -0.14, z], 'rgba(80,62,40,.2)', lw);
    }
    rb(ctx, 0.48, 0.75, 0.17, 0.2, 1.13, 2.25, '#3a3430');
    rl(ctx, [0.49, 0.26, 1.2], [0.49, 0.26, 2.2], '#a07c45', lw * 1.5);
    // dining set (centre-left)
    const chair = (x0, z0, backSide) => {
      for (const [dx, dz] of [[0.005, 0.005], [0.075, 0.005], [0.005, 0.105], [0.075, 0.105]]) rb(ctx, x0 + dx, x0 + dx + 0.01, 0.36, 0.5, z0 + dz, z0 + dz + 0.01, '#2b2723');
      rb(ctx, x0, x0 + 0.09, 0.33, 0.36, z0, z0 + 0.12, '#c9ad85');
      const bx = backSide < 0 ? x0 : x0 + 0.065;
      rb(ctx, bx, bx + 0.025, 0.14, 0.33, z0, z0 + 0.12, '#2b2723');
    };
    chair(-0.62, 1.98, -1);
    chair(-0.08, 1.98, 1);
    for (const [x, z] of [[-0.5, 2.13], [-0.2, 2.13], [-0.5, 1.78], [-0.2, 1.78]]) rb(ctx, x, x + 0.018, 0.27, 0.5, z, z + 0.018, '#5e4630');
    rb(ctx, -0.52, -0.16, 0.245, 0.27, 1.76, 2.15, '#8a6a48');
    rb(ctx, -0.36, -0.31, 0.18, 0.245, 1.93, 1.98, '#efe8dc');
    chair(-0.62, 1.8, -1);
    chair(-0.08, 1.8, 1);
    pendant(ctx, -0.42, -0.16, 1.96, lw, 0.8);
    pendant(ctx, -0.26, -0.16, 1.96, lw, 0.8);
  },

  /* 3 — master suite (renovated) */
  (ctx, lw, p, old) => {
    const gold = range(p, 0.85, 0.97);
    if (old) return suiteOld(ctx, lw);
    const lamp = 0.35 + 0.65 * gold;
    sideWindow(ctx, 1, 1.2, 2.1, -0.4, 0.38, lw, gold);
    lightPatch(ctx, 1, 1.2, 2.1, gold > 0 ? '255,206,140' : '255,244,225', 0.35 + 0.15 * gold);
    fq(ctx, [[0.745, -0.46, 2.1], [0.745, -0.46, 2.24], [0.745, 0.5, 2.24], [0.745, 0.5, 2.1]], '#efe7d8');
    // timber feature wall behind the bed
    fq(ctx, [[-0.5, -0.5, ZB - 0.004], [0.5, -0.5, ZB - 0.004], [0.5, 0.5, ZB - 0.004], [-0.5, 0.5, ZB - 0.004]], '#c9a87d');
    for (let x = -0.5; x <= 0.5; x += 0.04) rl(ctx, [x, -0.5, ZB - 0.004], [x, 0.5, ZB - 0.004], 'rgba(90,62,32,.28)', lw);
    // art (left wall)
    const art = [[-0.749, -0.28, 1.5], [-0.749, -0.28, 1.9], [-0.749, -0.05, 1.9], [-0.749, -0.05, 1.5]];
    fq(ctx, art, '#f4efe6'); sq(ctx, art, '#2b2723', lw * 2.5);
    fq(ctx, [[-0.749, -0.2, 1.58], [-0.749, -0.2, 1.82], [-0.749, -0.12, 1.82], [-0.749, -0.12, 1.58]], '#c9b08a');
    // rug
    fq(ctx, [[-0.48, 0.5, 1.4], [0.48, 0.5, 1.4], [0.48, 0.5, 2.25], [-0.48, 0.5, 2.25]], '#e2d6c2');
    // side tables + lamps
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -0.5 : 0.37, x1 = s < 0 ? -0.37 : 0.5;
      glow(ctx, (x0 + x1) / 2, 0.2, 2.18, 0.35, '255,210,150', 0.35 * lamp);
      rb(ctx, x0, x1, 0.33, 0.5, 2.1, 2.28, '#2b2723');
      rl(ctx, [(x0 + x1) / 2, 0.33, 2.19], [(x0 + x1) / 2, 0.28, 2.19], '#a07c45', lw * 2);
      rb(ctx, x0 + 0.03, x1 - 0.03, 0.2, 0.28, 2.15, 2.22, mixHex('#efe6d4', '#ffd9a0', lamp * 0.6));
      pendant(ctx, (x0 + x1) / 2, -0.12, 2.19, lw, lamp);
    }
    // bed
    rb(ctx, -0.34, 0.34, 0.02, 0.5, 2.21, 2.29, '#d6c8b0');
    rb(ctx, -0.32, 0.32, 0.37, 0.5, 1.68, 2.21, '#5f574e');
    rb(ctx, -0.31, 0.31, 0.3, 0.37, 1.7, 2.21, '#f5f1ea');
    rb(ctx, -0.27, -0.04, 0.22, 0.3, 2.06, 2.15, '#ebe4d8');
    rb(ctx, 0.04, 0.27, 0.22, 0.3, 2.06, 2.15, '#ebe4d8');
    rb(ctx, -0.32, 0.32, 0.295, 0.335, 1.69, 1.86, '#a07c45');
    if (gold > 0) {
      // low sun across the room
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(255,222,186,${0.55 * gold})`;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
      fq(ctx, [[0.75, 0.5, 1.3], [0.75, 0.5, 2.0], [-0.75, 0.5, 1.5], [-0.75, 0.5, 1.15]], `rgba(255,200,130,${0.18 * gold})`);
    }
  },
];

function suiteOld(ctx, lw) {
  sideWindow(ctx, 1, 1.2, 2.1, -0.4, 0.38, lw, 0, true);
  // exposed brick patch + cracks
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
    const x = -0.45 + c * 0.075 + (r % 2) * 0.035, y = 0.0 + r * 0.06;
    fq(ctx, [[x, y, ZB], [x + 0.065, y, ZB], [x + 0.065, y + 0.05, ZB], [x, y + 0.05, ZB]], (r + c) % 2 ? '#8a7366' : '#7c675b');
  }
  ctx.save();
  ctx.lineWidth = lw * 1.2;
  ctx.strokeStyle = 'rgba(40,38,35,.55)';
  ctx.beginPath();
  [[-0.749, -0.45, 1.3], [-0.749, -0.3, 1.38], [-0.749, -0.2, 1.33], [-0.749, -0.05, 1.45]].forEach((q, i) => {
    const s = RP(q[0], q[1], q[2]); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]);
  });
  ctx.stroke();
  ctx.beginPath();
  [[0.2, -0.5, ZB], [0.25, -0.38, ZB], [0.22, -0.28, ZB], [0.3, -0.15, ZB]].forEach((q, i) => {
    const s = RP(q[0], q[1], q[2]); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]);
  });
  ctx.stroke();
  ctx.restore();
  // dust sheet heap
  fq(ctx, [[-0.7, 0.5, 1.6], [-0.42, 0.5, 1.58], [-0.38, 0.45, 1.72], [-0.48, 0.41, 1.88], [-0.68, 0.42, 1.9], [-0.73, 0.47, 1.75]], '#d3cec4');
  // bucket
  rb(ctx, -0.2, -0.12, 0.42, 0.5, 1.6, 1.68, '#8e8a83');
  // step ladder
  ctx.lineCap = 'round';
  rl(ctx, [0.18, 0.5, 1.78], [0.26, -0.06, 1.88], '#6e6a64', lw * 3);
  rl(ctx, [0.34, 0.5, 1.78], [0.26, -0.06, 1.88], '#6e6a64', lw * 3);
  rl(ctx, [0.22, 0.5, 2.0], [0.26, -0.06, 1.88], '#5f5b56', lw * 3);
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    rl(ctx, [mix(0.18, 0.26, t), mix(0.5, -0.06, t), mix(1.78, 1.88, t)], [mix(0.34, 0.26, t), mix(0.5, -0.06, t), mix(1.78, 1.88, t)], '#6e6a64', lw * 2);
  }
  ctx.lineCap = 'butt';
  // bare bulb
  rl(ctx, [-0.05, -0.5, 1.8], [-0.05, -0.2, 1.8], '#3d3b38', lw * 1.5);
  glow(ctx, -0.05, -0.19, 1.8, 0.3, '240,235,200', 0.4);
  const [bx, by] = RP(-0.05, -0.19, 1.8);
  ctx.fillStyle = '#efe9cf';
  ctx.beginPath(); ctx.arc(bx, by, 0.014 / 1.8, 0, Math.PI * 2); ctx.fill();
}

/* ---------- walk + renovation timing ---------- */
const WALK = [[0.55, 0], [0.605, 1], [0.625, 1], [0.68, 2], [0.7, 2], [0.755, 3]];
function walk(p) {
  if (p <= WALK[0][0]) return 0;
  for (let i = 1; i < WALK.length; i++) {
    if (p <= WALK[i][0]) return mix(WALK[i - 1][1], WALK[i][1], ease(range(p, WALK[i - 1][0], WALK[i][0])));
  }
  return 3;
}
const wipeT = (p) => ease(range(p, 0.765, 0.84));

function drawInterior(ctx, p, unit, w, mobile) {
  const r = walk(p);
  const base = Math.min(3, Math.floor(r));
  const t = base >= 3 ? 0 : r - base;
  let k;
  ctx.save();
  if (base < 3) {
    // zoom about the fixed point that carries this room's opening onto the frame
    const o = openCenter(ROOMS[base].ox);
    const s = A / (OPEN_H * A / ZP); // = 3
    const c = [(o[0] * s) / (s - 1), (o[1] * s) / (s - 1)];
    k = Math.pow(s, t);
    ctx.translate(c[0], c[1]); ctx.scale(k, k); ctx.translate(-c[0], -c[1]);
    drawRoomRec(ctx, base, 3, 1 / (unit * k), p, false, 1 - range(t, 0.72, 0.97));
    ctx.restore();
    return null;
  }
  // final room: renovation wipe, then a slow settle at golden hour
  // final: settle in and frame the bed away from the closing headline (desktop)
  const settle = ease(range(p, 0.84, 0.97));
  k = mix(1, mobile ? 1.06 : 1.22, settle);
  ctx.translate(mobile ? 0 : 0.14 * settle, 0.04); ctx.scale(k, k); ctx.translate(0, -0.04);
  const lw = 1 / (unit * k);
  const wp = wipeT(p);
  const hw = w / 2 / unit;
  const wx = mix(-hw, hw, wp);
  if (wp > 0) drawRoomRec(ctx, 3, 0, lw, p, false, 1);
  if (wp < 1) {
    ctx.save();
    if (wp > 0) { ctx.beginPath(); ctx.rect(wx, -2, 4, 4); ctx.clip(); }
    drawRoomRec(ctx, 3, 0, lw, p, true, 1);
    ctx.restore();
  }
  ctx.restore();
  return wp > 0 && wp < 1 ? wx : null;
}

/* ================= MAIN ================= */
export function createPlaceholder() {
  return function render(ctx, w, h, p) {
    const mobile = w < 700;
    const unit = Math.max(w / A, h); // frame (aspect A) covers the viewport

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f9f7f2');
    sky.addColorStop(1, '#efe9df');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(unit, unit);
    let wipeX = null;
    if (p < 0.55) drawExterior(ctx, p, mobile, unit);
    else wipeX = drawInterior(ctx, p, unit, w, mobile);
    ctx.restore();

    // renovation line
    if (wipeX !== null) {
      const x = w / 2 + wipeX * unit;
      ctx.save();
      const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
      g.addColorStop(0, 'rgba(255,240,215,0)');
      g.addColorStop(0.5, 'rgba(255,240,215,.55)');
      g.addColorStop(1, 'rgba(255,240,215,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 40, 0, 80, h);
      ctx.fillStyle = '#a07c45';
      ctx.fillRect(x - 1, 0, 2, h);
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'right'; ctx.fillText('AFTER', x - 12, h * 0.16);
      ctx.textAlign = 'left'; ctx.fillText('BEFORE', x + 12, h * 0.16);
      ctx.restore();
    }

    // soft paper scrim on the side the chapter text sits on (desktop, inside)
    if (!mobile && p > 0.5) {
      const L = range(p, 0.55, 0.57) * (1 - range(p, 0.69, 0.71)) + range(p, 0.85, 0.88);
      const R = range(p, 0.71, 0.73) * (1 - range(p, 0.84, 0.86));
      if (L > 0) {
        const g = ctx.createLinearGradient(0, 0, w * 0.55, 0);
        g.addColorStop(0, `rgba(250,248,244,${0.86 * L})`);
        g.addColorStop(1, 'rgba(250,248,244,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      if (R > 0) {
        const g = ctx.createLinearGradient(w, 0, w * 0.45, 0);
        g.addColorStop(0, `rgba(250,248,244,${0.86 * R})`);
        g.addColorStop(1, 'rgba(250,248,244,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
    }

    // vignette
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.78);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(150,120,80,.12)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  };
}
