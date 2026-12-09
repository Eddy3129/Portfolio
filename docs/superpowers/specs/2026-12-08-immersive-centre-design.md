# The Eddy Lim Centre: immersive portfolio (hybrid 3D) — design

Date: 2026-12-08 · Branch: `feat/immersive-centre` · Status: for approval (Eddy's answers folded in)

## Intent

Anyone who visits should leave knowing two things: **Eddy's life trajectory** and **his expertise as an AI solutions architect**. The site becomes one building, the Eddy Lim Centre, that the visitor walks through:

| Route | Room | What it says |
|---|---|---|
| `/` | Lobby (cutaway overview of the whole building) | Who Eddy is; the four rooms |
| `/experience` | Cinema | Life trajectory, as a reel playing on a big screen |
| `/projects` | Museum hall | Expertise, as working exhibits |
| `/about` | Drafting studio | How an AI solutions architect works |
| `/contact` | Front desk | A visitor badge (email and links) and a letter you write to Eddy |

It must feel like a professional, immersive website, not a mock: large readable type, granular detailed rooms, smooth camera, sound.

## Goals

- One persistent 3D world; moving between pages is a **camera flight** through the building, not a page reload.
- In the cinema the screen is **flat, square-on and centred**, filling most of the viewport; the projector stands at the side and its beam lands on the screen.
- All text is real HTML: crisp at any size, selectable, accessible, indexable. Content still comes from Hygraph through `lib/actions.js`.
- Rooms are detailed up close (seats, trims, fixtures, materials), not boxes.
- 60 fps on an M-series MacBook at 1440p; it must not repeat the Axium figure's lag.
- Procedural sound on interactions (port of the spike's `sfx.js`), with a visible toggle.

## Non-goals (this pass)

- Rebuilding all 17 anatomy figures as 3D models (that is approach A, kept as the fallback if the hybrid disappoints).
- Changing the Hygraph schema or content.
- A light theme for the 3D world (dark only; existing light/dark tokens stay for HTML).

## Anti-goals (fail even if it "works")

- Text too small to read, or text baked into textures.
- Jank: dropped frames during flights, long load stalls, fans spinning at idle.
- Scroll-jacking, forced intros, camera shake, flights longer than ~1.6 s, or anything that induces motion sickness.
- Navigation that only works by clicking the 3D scene (the navbar and URLs must always work).

## Approaches considered

- **A. Everything in true 3D** — building, rooms and every exhibit modelled in three.js. Most immersive; rebuilds 17 exhibits; heaviest to run. *Not chosen now; the fallback.*
- **B. Hybrid (chosen by Eddy)** — rooms, furniture, projector, lighting and camera are real 3D; the detailed anatomy figures and the experience page appear as crisp HTML/SVG panels locked to surfaces in the scene (the screen, the vitrines) when the camera stops square-on in front of them.
- **C. 2D SVG plus WebGL light layers** — cheapest; does not feel like walking through a building. Rejected.

## Decided

- Stack: existing Next.js 16 App Router, React 19, `@react-three/fiber`, `@react-three/drei`, `three` (all already installed). Add only `@react-three/postprocessing` if bloom/grain need it.
- One `<Canvas>` mounted once in the root layout (client component, loaded with `next/dynamic`, `ssr: false`), behind the page content. Pages render their HTML as now; each page also declares its **shot** (room + camera pose). The canvas listens to the route and flies the camera.
- Panels: HTML stays in the DOM. When a shot is reached, the panel's 3D rectangle (screen or vitrine face) is projected to the viewport and the HTML is placed exactly over it with a CSS transform (no CSS 3D needed because the camera is square-on at rest). During a flight the panel fades out and the 3D surface shows a glow / still; it fades back in on arrival.
- Cinema shot is square-on to the screen; screen aspect 2.39:1; the experience UI (carousel + panel) is redesigned at real web size on that rectangle.
- Projector in the cinema is a 3D model at the side (reels, lamphouse, lens, beam), driven by the existing `model.mjs` (24 fps, Geneva timing, shutter). Beam is a volumetric cone shader with dust; light flicker follows the shutter mean, never raw 48 Hz flashes (WCAG 2.3.1).
- Sound: `sfx.js` ported to a client module; toggle in the navbar; remembered in `localStorage`.
- Visual tokens from `docs/research/cinema-theme-redesign.md`: one warm lamp accent `#ffb547` on neutral darks; JetBrains Mono for labels/readouts, Space Grotesk for body.
- Accessibility: canvas `aria-hidden`; every interaction has an HTML control; `prefers-reduced-motion` turns flights into cross-fade cuts; keyboard focus visible.
- Fallback: no WebGL, low power (`navigator.deviceMemory < 4` or save-data) or reduced data → no canvas, a still image per room behind the same HTML.
- **Museum = the 7 projects, each a working anatomy figure** (the same kind as Give Protocol): Emergency Intelligence for Ambulance Network and Call Centres, CareerOS, FinIntel, Vouchie, Give Protocol, MyTaxMate, SnapSolve. Give Protocol's figure exists; the other six are built with the anatomy skill, each modelled on what that project really does (researched from its description, photos, links and the repo/demo where available) before any drawing. Each case also carries a wall label (number, title, date, stack, summary, links).
- **Experience figures live in the cinema:** Give Protocol (Project Builder), Axium FDE and Chinese Cultural Society tea play on the screen as part of their scene and can open full size.
- **Contact = writing a letter on a typewriter.** The front desk room opens on a printed label (email with copy, GitHub, LinkedIn, "Sit at the typewriter"); sitting down flies the camera into a first-person view over a detailed 1930s typewriter on the visitors' writing table. The real HTML form (letter, signed name, reply-to email, hCaptcha, honeypot) is the source of truth and stays visible beside the machine (a bottom sheet on phones); every keystroke is mirrored onto the 3D sheet in the platen (redrawn only on change) with the carriage stepping, the typebar striking, the key dipping, the bell near the margin and the return on a new line, with procedural typewriter sounds behind the sound toggle. Esc or "Stand up" returns to the room. Posting keeps the existing client-side Web3Forms POST (same access key and fields); the sheet rolls out, folds in three, goes into an envelope, is sealed with wax and dropped in the post tray, and the label says the letter is posted (errors return to the typewriter with the message). Reduced motion makes every state instant.
- Delivery in phases, each reviewed in the browser before the next:
  1. World shell + camera/flight system + lobby + cinema (screen, seats, curtains, projector, beam) + experience UI on the screen + sound.
  2. Museum hall: cases, labels, walking between exhibits, Give Protocol installed.
  3. The six new project figures, one at a time (each: research → model → figure → install in its case).
  4. Drafting studio (about) and front desk with the letter (contact).
  5. Performance pass, fallback, mobile layout, accessibility audit.

## Calls made by Claude (correct any)

- The current home particle-head scene (`components/home/AsciiScene.jsx`) is retired; the lobby replaces it.
- The navbar keeps the four links but labels them by room ("Cinema · Experience" etc.).
- 3D geometry is procedural (built in code) rather than imported GLB models, so it stays editable and small.
- Anatomy figures move into the repo as self-contained pages under `public/exhibits/` and load lazily into their panels (an isolated iframe each, only the one in view running); the Axium figure gets the lighter build before it ships.
- On phones, the camera uses fixed framed shots per room with the HTML below the canvas rather than over it.

- **Visual reference:** the Desktop spikes Eddy reviewed (`spike-a-building.html`, `spike-b-museum.html`, `career-projector.html` v2, source in `~/Desktop/spikes-src` and `~/Desktop/career-projector-src`) set the layout, room order and framing; the 3D build refines them, it does not start over. The cinema screen UI follows the v2 replica, redesigned at real web size.
- **Long content:** each route opens on its room with the panel as a full-viewport hero; anything longer (about tabs, tech stack, project details) continues as normal scrolling HTML below, while the canvas stays fixed behind the hero. No scroll-driven camera.
- **Release:** the branch merges only after phase 5; the live site is unchanged until then, so unbuilt rooms need no interim state. Retired components (AsciiScene, Hologram) are deleted in the phase that replaces them.

## Left to the builder

Exact geometry, materials, light values, flight paths and easing curves, file/module layout, how panels are measured and synced, which still images feed the fallback, and test strategy — within the goals and anti-goals above.
