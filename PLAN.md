# Raj Interior Buildac: Scroll-Controlled Video Website Plan (v2)

## 1. Concept: a cinematic scroll film

A full-screen background film whose **frames are driven by scroll**. Scrolling down plays it forward, scrolling up plays it back. Clean text overlays fade in and out over the footage at set points. After the film, the page continues with calm, modern content sections.

This replaces the code-built 3D scene from v1. The footage itself gives the 3D look, so it looks more realistic, is simpler to build, and runs better on phones.

### The film: one continuous camera move, about 10–15 seconds

| Scroll | Footage | Overlay text |
|---|---|---|
| 0–12% | Aerial drone shot over an empty plot at dawn | **Raj Interior Buildac**, "Building Spaces. Crafting Interiors. Since 2005." |
| 12–30% | The structure rises: foundation, columns, slabs | **Construction**: residential, commercial, turnkey |
| 30–45% | Facade and glass complete; the camera circles the building | **Builder & Developer**: property planning and development |
| 45–65% | The camera moves through the window into the interior; the space fills in (walls, finishes, furniture) | **Interior Designing & Execution** |
| 65–80% | An old room changes into a new one | **Renovation**: homes, offices, commercial spaces |
| 80–100% | Pull back to the finished building at dusk, warm lights on | "19+ years of building trust", with a **Get a Quote** button |

Each overlay uses the same treatment: a small gold label, a large serif headline, one line of supporting text, and a fade-and-slide reveal.

---

## 2. Getting the video (the most important step)

The footage must be **one continuous shot with no cuts**, so that scrubbing feels smooth.

| Option | Quality | Cost / time |
|---|---|---|
| **A. AI-generated** (Veo, Kling, Runway, Sora): generate 3–5 shots that run into each other, then join them with matching start and end frames | Good, cinematic | Low / fast. **Recommended to start** |
| **B. Blender or Lumion render** of a building being constructed | Best and fully controllable | Higher / slower |
| **C. Stock footage** (construction timelapse plus interior walkthrough) | Real, but hard to make continuous | Medium |
| **D. The client's own drone footage** of a real project | Most authentic | Depends on availability |

---

## 3. Technical approach: image sequence on a canvas

Scrubbing a `<video>` element by setting `currentTime` is jerky, especially in Safari. The reliable method, the one Apple product pages use, is to play back the film as frames:

1. Export the video to frames with ffmpeg as **WebP** files: about 150–200 frames for desktop at 1920px, and a separate mobile set of about 90–120 frames at 1080px.
2. Preload the first frame right away, then stream in the rest in the background.
3. Use **GSAP ScrollTrigger** to pin a full-screen `<canvas>` and map scroll progress to a frame index, then draw that frame. Images are scaled like `object-fit: cover`.
4. Use **Lenis** for smooth, inertial scrolling, so frame changes feel like a film.
5. Overlay text is placed in normal HTML on top of the canvas, with GSAP timelines keyed to the same scroll progress.

```bash
ffmpeg -i film.mp4 -vf "fps=15,scale=1920:-1" -c:v libwebp -quality 70 public/frames/desktop/%04d.webp
ffmpeg -i film.mp4 -vf "fps=10,scale=1080:-1" -c:v libwebp -quality 65 public/frames/mobile/%04d.webp
```

Weight budget: about 8–12 MB on desktop and 3–5 MB on mobile, loaded progressively.

**Stack:** Vite, GSAP with ScrollTrigger and SplitText, Lenis, and plain HTML/CSS. No 3D library is needed.

---

## 4. Page structure

```
┌─ Preloader ─────────────── thin gold progress line, "RI" monogram
├─ SCROLL FILM (pinned) ──── about 500vh of scroll
│    Hero → Construction → Builder & Developer → Interiors → Renovation → CTA
├─ About ────────────────── journey since 2005, vision, mission, approach
├─ Numbers ──────────────── counters (years, projects, clients, cities)
├─ Projects ─────────────── filterable grid, tap to open a lightbox
├─ Collaboration ────────── 4 partnership types, plus an enquiry form
├─ Contact ──────────────── form, phone, email, WhatsApp, map slot
└─ Footer
```

Sections after the film use light, restrained motion: content fades and rises as it enters, images reveal from behind a mask, and the counters tick up. The film is the showpiece, and everything else stays calm and readable.

---

## 5. Modern, clean design direction

- **Layout:** lots of whitespace, a 12-column grid, wide margins, one idea per screen
- **Colour:**
  - Charcoal `#141414` for the film and dark sections
  - Off-white `#F5F2EC` for the content sections
  - Beige `#D9CBB3` as a secondary surface
  - Bronze `#B08D57` only for small accents: labels, lines, the primary button
- **Type:**
  - *Cormorant Garamond* or *Playfair Display* for very large headlines
  - *Inter* or *Manrope* for UI and body text
  - Small uppercase labels with wide letter-spacing
- **Overlays:** no boxes or heavy panels; text sits directly on the footage over a soft dark gradient so it stays readable
- **Header:** minimal and transparent at first, then a solid bar after scrolling. Logo on the left, "Enquire" on the right, and a full-screen menu
- **Mobile:** sticky bottom bar with **Call** and **WhatsApp** buttons, plus a floating WhatsApp button on desktop
- **Details:** thin 1px dividers, gold section numbers (01, 02…), and a scroll-progress line in the film

---

## 6. Performance and accessibility

- The first frame and the hero text appear right away; the remaining frames load progressively
- Phones get a smaller frame set; slow or data-saver connections get fewer frames
- With `prefers-reduced-motion`, the film is replaced by a single still image and text sections
- Portfolio images load only when needed, the frame canvas is resized correctly for high-density screens, and drawing pauses when the film is offscreen
- Target: Lighthouse score of 85 or more on mobile

---

## 7. Folder structure

```
interior/
├── index.html
├── public/
│   ├── frames/desktop/   0001.webp …
│   ├── frames/mobile/    0001.webp …
│   └── images/projects/
└── src/
    ├── main.js            (Lenis and GSAP setup)
    ├── film.js            (frame loader, canvas renderer, scroll scrub)
    ├── overlays.js        (text cues for each chapter)
    ├── sections.js        (reveals, counters, projects filter, lightbox)
    ├── forms.js           (validation and submission, WhatsApp link)
    └── styles/ (tokens.css, base.css, sections.css)
```

---

## 8. Build phases

| # | Phase | Output |
|---|---|---|
| 1 | Write the shot list and source or generate the film | One continuous MP4 |
| 2 | Project setup, design tokens, fonts | Skeleton |
| 3 | Frame extraction and the canvas scrub engine (built with a placeholder video first) | Scroll-controlled film works |
| 4 | Overlay text cues for each chapter | Film tells the story |
| 5 | Content sections: About, Numbers, Projects, Collaboration, Contact | Complete page |
| 6 | Forms, WhatsApp, map slot | Enquiries work |
| 7 | Mobile tuning, reduced-motion fallback, SEO, Lighthouse | Production-ready |

Phases 2–5 can start with a placeholder video, and the real footage drops in later.

---

## 9. Needed from the client

Logo (SVG), phone and WhatsApp number, email, address, real numbers, project photos with details, milestones since 2005, and social links. Real drone or site footage is also welcome.
