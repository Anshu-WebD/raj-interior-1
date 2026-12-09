import './styles/tokens.css';
import './styles/base.css';
import './styles/sections.css';
import 'lenis/dist/lenis.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { Film } from './film.js';
import { initOverlays } from './overlays.js';
import { initSections } from './sections.js';
import { initForms, applyConfig } from './forms.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop(); // until preloader finishes
}

/* ---------- content ---------- */
applyConfig();
initForms();

/* ---------- film ---------- */
const filmEl = document.querySelector('.film');
const film = new Film(filmEl.querySelector('.film__canvas'));
const updateOverlays = initOverlays(filmEl);

ScrollTrigger.create({
  trigger: filmEl,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    film.setProgress(self.progress);
    updateOverlays(self.progress);
  },
});
updateOverlays(0);
gsap.ticker.add(() => film.tick());

/* ---------- preloader ---------- */
const pre = document.querySelector('.preloader');
const preBar = pre.querySelector('.preloader__line i');
const preNum = pre.querySelector('.preloader__count span');
const shown = { v: 0 };
let loaded = 0;
const showProgress = () => {
  preBar.style.transform = `scaleX(${shown.v})`;
  preNum.textContent = Math.round(shown.v * 100);
};

const started = performance.now();
await film.init((p) => {
  loaded = p;
  gsap.to(shown, { v: loaded, duration: 0.4, overwrite: true, onUpdate: showProgress });
});
await document.fonts?.ready;
const wait = Math.max(0, 1100 - (performance.now() - started));
await gsap.to(shown, { v: 1, duration: wait / 1000 + 0.3, ease: 'power2.inOut', onUpdate: showProgress });

initSections(lenis);
ScrollTrigger.refresh();

gsap.to(pre, {
  yPercent: -100,
  duration: 1.1,
  ease: 'expo.inOut',
  onComplete: () => pre.remove(),
});
setTimeout(() => {
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
  lenis?.start();
}, 450);
