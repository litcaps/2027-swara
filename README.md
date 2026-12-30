# Swara Fest 2027 Countdown

A fullscreen, single-page countdown for **Swara Fest 2027**, **31 January 2027, 00:00 WITA / UTC+8** (Samarinda). Static HTML, CSS and vanilla JS: no build step, no backend, no external requests.

Site copy is in English; this README is for whoever runs or deploys it.

## What is inside

- **Entry screen ("threshold")** with `Swara Fest 2027` and `Every ending is a new beginning.` One button, **Enter Swara Fest**, fades in "Rona Merah Langit" by Kunto Aji and reveals the scene. The music then keeps playing in the background; the dock lets the visitor pause or mute it.
- **Main scene**: cinematic background rebuilt from the reference cover's palette and motifs (oxblood-rose wall, ivory plaster with leaf shadows, emerald floor), light dust, grain, soft glows, slow Ken Burns drift and pointer parallax. No text, logo, watermark, cover art or bench from the reference image.
- **Countdown**: `DAYS`, `HOURS`, `MINUTES`, `SECONDS` as rolling editorial digit reels, synced to the real clock, one step per second.
- **Zero state**: countdown stops, masthead and timer are swapped for `SWARA FEST 2027!` and `May this night bring new memories, new music, and endless happiness.` with a soft sunrise glow plus canvas confetti and small fireworks for about 13 seconds.
- **Audio dock** (bottom-right): play/pause, mute/unmute, animated equalizer while playing, 44px tap targets, smooth Web Audio fades with a volume-fade fallback. Shows the track title and artist from 601px up; shows equalizer + buttons only on phones.
- **Accessibility**: semantic headings, single screen with no scroll, screen-reader countdown summary, polite live announcement at zero, visible focus rings, `inert` background while the entry screen is open, and a full `prefers-reduced-motion` path (static reels, no dust, no canvas celebration).
- **SEO**: title, description, Open Graph/Twitter tags, theme color, SVG favicon and a 1200x630 social cover.

## Run locally

Any static file server works. From this folder:

```powershell
python -m http.server 8123 --bind 127.0.0.1
# open http://127.0.0.1:8123/
```

Opening `index.html` directly from disk also works in most browsers, but a local server is closer to production. (Python's server may report `.webp`/`.woff2` as `application/octet-stream`; browsers still use them correctly.)

## Deploy

Everything is static. There is no build command and no output directory: the project root is the site root.

### Vercel

- **Connected repo**: `https://github.com/litcaps/2027-swaram` (also mirrored to `https://github.com/litcaps/2027-swara`), live at `https://2027-swaram.vercel.app`. Every push to `main` redeploys. Site files must stay in the repo root (no zip, no subfolder), otherwise Vercel has no `index.html` and returns 404.
- **Dashboard**: add a new project, import the repository, choose **Other** as framework, leave build command empty and output directory as `.` (root). Deploy.
- **CLI**: `npx vercel --prod` from this folder.

### Netlify

- **Drag and drop**: open Netlify Drop and drag this whole folder in. `index.html` is served as the root.
- **Git**: new site from the repository, leave build command empty and publish directory as `.`.
- **CLI**: `npx netlify deploy --prod --dir .`

`vercel.json` and `netlify.toml` are not required. Optional `robots.txt` is included.

### Social preview URLs

`og:image`, `twitter:image`, `og:url` and `<link rel="canonical">` in `index.html` already point at `https://2027-swaram.vercel.app/`. If you move to a custom domain, update those four URLs. The preview image (`assets/img/og-cover.jpg`) is 1200x630.

## Files

```
index.html                  Page markup, meta/OG tags, entry screen, countdown, zero state, audio dock
styles.css                  Design tokens, layout, type scale, motion, responsive + reduced-motion rules
app.js                      Countdown, rolling reels, zero state, audio fades, confetti/fireworks, dust, parallax
robots.txt                  Allow all crawlers
README.md                   This file
assets/
  bg/scene-desktop.webp     1920x1080 background (16:9 and wider)
  bg/scene-mobile.webp      1080x1920 background (portrait / square viewports)
  audio/rona-merah-langit.m4a   Optimized backsound, AAC 112 kbps, 5:31, loops
  fonts/                    Bodoni Moda (normal + italic) and Instrument Sans, latin woff2 + OFL licenses
  img/grain.png             Paper grain tile used by the UI
  img/favicon.svg           Split tile emblem
  img/og-cover.jpg          1200x630 social preview
  source/                   Untouched originals (reference cover + original audio). NOT loaded by the site.
tools/
  scene.html                Canvas generator for the background images. Not loaded by the site.
  og-cover.html             Generator for the social preview. Not loaded by the site.
```

Deploying `assets/source` and `tools` is harmless but unnecessary. If you want the smallest deploy, you can exclude `assets/source`, `tools` and this `README.md`.

## Customize

- **Target moment**: `TARGET` at the top of `app.js` is `Date.UTC(2027, 0, 30, 16, 0, 0)` (31 Jan 2027, 00:00 WITA = 30 Jan 2027, 16:00 UTC). Samarinda is on WITA (UTC+8) with no daylight saving, so a fixed UTC instant is exact. If you change the date, time or city, also update the strings in `index.html` (`31 January 2027`, `Samarinda`, `WITA`, `UTC+8`, `SWARA FEST`, `2027!`) and the matching strings in `app.js` (screen-reader summary, post-target kicker, zero-state title and announcement).
- **Copy**: all visible text lives in `index.html`.
- **Colors and type**: tokens at the top of `styles.css` (`--ink`, `--accent`, `--gold`, `--cream`, `--wine`, `--split`).
- **Music**: replace `assets/audio/rona-merah-langit.m4a` and the `<source>` in `index.html`; update the track title/artist in the dock and the credit line on the entry screen. The audio element is set to `loop`.
- **Background**: replace `assets/bg/scene-desktop.webp` (1920x1080) and `assets/bg/scene-mobile.webp` (1080x1920), or edit and re-run `tools/scene.html` in a browser and re-export.

## Behavior notes

- **Timekeeping**: every tick is computed from `Date.now()` against the fixed UTC target, scheduled to the next second boundary, and re-synced when the tab becomes visible again. Background tabs do not drift; the zero state triggers on the first tick at or after 00:00 WITA, even if the visitor opens the page days early.
- **Opening the page after the target**: the zero state is prepared behind the entry screen with the updated kicker (`31 January 2027 · Samarinda, WITA`). The single entry button starts the music and the celebration.
- **Music**: nothing plays before the visitor presses "Enter Swara Fest" (browsers block unmuted autoplay without a tap). After that the track plays in the background on loop; the dock can pause, resume, mute and unmute with smooth fades. At zero the backsound continues (or resumes if it was paused). If the file fails to load, the dock shows "Music unavailable".
- **Zero state**: the countdown freezes at zero, the `SWARA FEST 2027!` heading receives focus for keyboard and screen-reader users, `document.title` becomes `Swara Fest 2027! · Countdown`, and the live region announces the greeting plus message. The celebration canvas stops and clears after roughly 13 seconds.
- **Reduced motion**: system "reduce motion" disables the Ken Burns drift, dust, reel slides (digits update instantly), entrance animations and the confetti/fireworks canvas; opacity-only transitions remain.

## Credits and licenses

- **Music**: "Rona Merah Langit" by Kunto Aji, supplied by the project owner and used as requested. All rights remain with the artist and rights holders; this project claims no ownership. Replace or remove the file before public/commercial distribution if you do not hold the rights.
- **Reference image**: supplied by the project owner. The original is kept untouched in `assets/source/reference-cover.png`; the site only reuses its background palette/motifs through a newly generated illustration.
- **Fonts**: Bodoni Moda and Instrument Sans, SIL Open Font License 1.1. License texts are in `assets/fonts/OFL-BodoniModa.txt` and `assets/fonts/OFL-InstrumentSans.txt`.
- **Code**: hand-written for this project; no third-party JS libraries or trackers.

## Browser support

Targets current Chrome, Edge, Safari and Firefox on desktop and mobile. The soundtrack is AAC in an MP4/M4A container, supported by current versions of all four.

Verified during build with headless Chromium (Playwright): entry, audio play/pause/resume/mute/unmute fades, keyboard flow, live countdown transition to zero via controlled clock, post-target load, reduced-motion mode, no console errors, and layout from 320px phones up to 1920px desktop, including short landscape phones (568x320, 667x375, 844x390). Safari, Firefox and physical devices were not available here, so give the final link a quick check on your own phone before sharing.
