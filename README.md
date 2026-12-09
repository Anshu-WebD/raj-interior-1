# Raj Interior Buildac — Website

Single-page, scroll-controlled cinematic website. Vite + GSAP ScrollTrigger + Lenis.

## Run

```bash
npm install
npm run dev       # local dev server (also reachable from your phone on the same Wi-Fi)
npm run build     # production build → dist/
npm run preview   # preview the production build
```

## Adding the real scroll film

Until real footage exists, the site renders a **procedural placeholder film** (src/placeholder.js).
When you have the video (one continuous shot, ~10–15 s, 1080p+):

```bash
npm run frames -- path/to/film.mp4
```

This writes WebP frame sequences + `public/frames/manifest.json`. The site detects them automatically
and switches from the placeholder to the real film — no code change needed.
Chapter text timings live in `index.html` (`data-from` / `data-to` on each `.chapter`, 0–1 of the film).

## Where to put client content

| What | Where |
|---|---|
| Phone, WhatsApp, email, address, map, form endpoint, socials | `src/config.js` |
| Projects (title, category, status, photo, description) | `src/data.js` + images in `public/images/projects/` |
| Stats (projects / clients / cities) | `index.html` → `data-count` in the Numbers section |
| Milestones, vision, mission, copy | `index.html` |
| Logo | replace the `RI` mark in `index.html` header/footer + `public/favicon.svg` |

## Forms

With `formEndpoint` empty, forms run in demo mode (validated, logged to console).
Set it to a Formspree (or similar) endpoint to receive real enquiries by email.
