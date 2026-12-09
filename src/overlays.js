const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, a, b) => clamp((p - a) / (b - a));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/** Text chapters over the film, keyed to the same scroll progress. */
export function initOverlays(root) {
  const chapters = [...root.querySelectorAll('.chapter')].map((el) => ({
    el,
    a: parseFloat(el.dataset.from),
    b: parseFloat(el.dataset.to),
    parts: [...el.querySelectorAll('.c-anim')],
    first: el.classList.contains('chapter--hero'),
    last: el.classList.contains('chapter--final'),
  }));
  const bar = root.querySelector('.hud__bar i');
  const count = root.querySelector('.hud__count b');
  const hint = root.querySelector('.hud__hint');
  const FADE = 0.03;
  let lastActive = -1;

  return function update(p) {
    let active = 0;
    chapters.forEach((c, ci) => {
      const outT = c.last ? 1 : 1 - range(p, c.b - FADE, c.b);
      if (c.first) {
        // hero: intro is CSS-animated on children; scroll only fades the whole block out
        c.el.style.opacity = outT;
        c.el.style.transform = `translate3d(0, ${(1 - outT) * -40}px, 0)`;
        c.el.style.visibility = outT <= 0.001 ? 'hidden' : 'visible';
      } else {
        let vis = 0;
        c.parts.forEach((el, k) => {
          const inT = easeOut(range(p, c.a + k * 0.008, c.a + FADE + k * 0.008));
          const o = Math.min(inT, outT);
          vis = Math.max(vis, o);
          el.style.opacity = o;
          el.style.transform = `translate3d(0, ${(1 - inT) * 36 - (1 - outT) * 24}px, 0)`;
        });
        c.el.style.visibility = vis <= 0.001 ? 'hidden' : 'visible';
      }
      if (p >= c.a) active = ci;
    });
    if (bar) bar.style.transform = `scaleX(${p})`;
    if (count && active !== lastActive) {
      count.textContent = String(active + 1).padStart(2, '0');
      lastActive = active;
    }
    if (hint) hint.style.opacity = 1 - range(p, 0, 0.03);
  };
}
