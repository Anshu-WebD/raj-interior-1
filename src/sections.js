import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PROJECTS, CATEGORY_LABEL } from './data.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- placeholder artwork for projects without photos ---------- */
function placeholderArt(i, category) {
  const tones = [['#2a2a2d', '#3a352e'], ['#d9cbb3', '#c4b393'], ['#1f2022', '#2f2b26'], ['#e9e1d3', '#d6c7ad']];
  const [a, b] = tones[i % tones.length];
  const dark = i % 2 === 0;
  const stroke = dark ? '#b08d57' : '#6b5a3e';
  let shapes = '';
  if (category === 'interiors' || category === 'renovation') {
    shapes = `<path d="M60 40 L60 220 M340 40 L340 220 M60 220 L20 300 M340 220 L380 300 M60 40 L20 0 M340 40 L380 0" />
      <rect x="60" y="40" width="280" height="180"/>
      <rect x="210" y="70" width="100" height="110"/><path d="M260 70v110M210 135h100"/>
      <rect x="90" y="150" width="100" height="45" rx="4"/><rect x="95" y="128" width="90" height="26" rx="4"/>
      <path d="M140 0 v60"/><path d="M125 60 h30 l-6 -10 h-18z"/>`;
  } else {
    const h = [120, 180, 150, 210, 140];
    shapes = h.map((v, k) => {
      const x = 40 + k * 66;
      const rows = Math.floor(v / 28);
      let win = '';
      for (let r = 0; r < rows; r++) win += `<path d="M${x + 12} ${280 - v + 18 + r * 28} h32"/>`;
      return `<rect x="${x}" y="${280 - v}" width="56" height="${v}"/>${win}`;
    }).join('') + '<path d="M10 280 H390"/>';
  }
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#g${i})"/>
    <g fill="none" stroke="${stroke}" stroke-width="1.2" opacity=".8">${shapes}</g>
  </svg>`;
}

function media(p, i) {
  return p.image
    ? `<img src="${p.image}" alt="${p.title}" loading="lazy" decoding="async" />`
    : placeholderArt(i, p.category);
}

/* ---------- projects grid + filters + lightbox ---------- */
function initProjects(lenis) {
  const grid = document.getElementById('project-grid');
  if (!grid) return;
  grid.innerHTML = PROJECTS.map((p, i) => `
    <button class="card" data-index="${i}" data-category="${p.category}" data-status="${p.status}">
      <div class="card__media">${media(p, i)}</div>
      <div class="card__body">
        <p class="card__meta">${CATEGORY_LABEL[p.category]} <span class="badge badge--${p.status}">${p.status}</span></p>
        <h3 class="card__title">${p.title}</h3>
        <p class="card__loc">${p.location}</p>
      </div>
    </button>`).join('');

  const cards = [...grid.querySelectorAll('.card')];
  const buttons = document.querySelectorAll('.filters button');
  buttons.forEach((btn) => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    buttons.forEach((b) => { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-selected', b === btn); });
    const show = cards.filter((c) => f === 'all' || c.dataset.category === f || c.dataset.status === f);
    const hide = cards.filter((c) => !show.includes(c));
    gsap.to(hide, { autoAlpha: 0, scale: 0.97, duration: 0.25, onComplete: () => hide.forEach((c) => (c.hidden = true)) });
    show.forEach((c) => (c.hidden = false));
    gsap.fromTo(show, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.05, ease: 'power3.out', delay: 0.2,
      onComplete: () => ScrollTrigger.refresh() });
  }));

  // lightbox
  const lb = document.querySelector('.lightbox');
  const lbMedia = lb.querySelector('.lightbox__media');
  const open = (i) => {
    const p = PROJECTS[i];
    lbMedia.innerHTML = media(p, i);
    lb.querySelector('.lightbox__meta').textContent = `${CATEGORY_LABEL[p.category]} · ${p.status} · ${p.location}`;
    lb.querySelector('.lightbox__title').textContent = p.title;
    lb.querySelector('.lightbox__desc').textContent = p.description;
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    lenis?.stop();
    lb.querySelector('.lightbox__close').focus();
  };
  const close = () => {
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    lenis?.start();
  };
  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (card) open(+card.dataset.index);
  });
  lb.querySelector('.lightbox__close').addEventListener('click', close);
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  lb.querySelector('.lightbox__cta').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lb.classList.contains('is-open')) close(); });
}

/* ---------- reveal on scroll ---------- */
function initReveals() {
  const items = gsap.utils.toArray('[data-reveal]').filter((el) => !el.closest('.film'));
  if (reduced) return;
  gsap.set(items, { autoAlpha: 0, y: 40 });
  ScrollTrigger.batch(items, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.08 }),
  });

  // card image mask reveal
  gsap.utils.toArray('.card__media').forEach((el) => {
    gsap.fromTo(el, { clipPath: 'inset(100% 0 0 0)' }, {
      clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'power3.inOut',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  // timeline line draw
  const tl = document.querySelector('.timeline');
  if (tl) {
    gsap.fromTo(tl, { '--line': 0 }, { '--line': 1, ease: 'none', scrollTrigger: { trigger: tl, start: 'top 85%', end: 'bottom 60%', scrub: true } });
  }
}

/* ---------- counters ---------- */
function initCounters() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = +el.dataset.count;
    if (reduced) { el.textContent = target; return; }
    const obj = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(obj, { v: target, duration: 2, ease: 'power2.out', onUpdate: () => (el.textContent = Math.round(obj.v)) }),
    });
  });
}

/* ---------- header, menu, anchors ---------- */
function initChrome(lenis) {
  const header = document.querySelector('.header');
  ScrollTrigger.create({
    trigger: '.film', start: 'bottom top+=80',
    onEnter: () => header.classList.add('is-solid'),
    onLeaveBack: () => header.classList.remove('is-solid'),
  });
  ScrollTrigger.create({
    start: 40, end: 'max',
    onToggle: (self) => header.classList.toggle('is-scrolled', self.isActive),
  });

  const burger = document.querySelector('.burger');
  const menu = document.getElementById('menu');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-hidden', !open);
    open ? lenis?.stop() : lenis?.start();
  };
  burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : document.querySelector(id);
    if (target === null) return;
    e.preventDefault();
    if (document.body.classList.contains('menu-open')) setMenu(false);
    // pre-select a service in the contact form
    if (a.dataset.service) {
      const sel = document.querySelector('[data-form="contact"] select[name="service"]');
      if (sel) sel.value = a.dataset.service;
    }
    if (lenis) lenis.scrollTo(target, { offset: id === '#top' ? 0 : -70, duration: 1.6 });
    else if (target === 0) window.scrollTo({ top: 0 });
    else target.scrollIntoView();
  });
}

export function initSections(lenis) {
  initProjects(lenis);
  initReveals();
  initCounters();
  initChrome(lenis);
}
