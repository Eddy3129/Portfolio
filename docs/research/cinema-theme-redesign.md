# Cinema / Projector Theme Redesign: Research

Date: 2026-12-08. Scope: unifying the portfolio (Next.js 16 App Router, React 19, Tailwind v4, framer-motion, R3F, Hygraph) around one hero figure, an isometric 35mm projector throwing the experience page onto a 2.39:1 screen, plus a per-item isometric "mechanism" figure. Current repo state: `app/layout.jsx` already loads JetBrains Mono + Space Grotesk, and `app/template.jsx` already wraps pages in React `<ViewTransition>`. Both carry over.

## TL;DR

- **One drawing system, two moods.** The technical-figure language (0.6px lines, four-tone mono, one lit accent, `Fig n` cards) is the system. Cinema is the *narrative wrapper*: copy, labels, transitions. Keep it out of the controls, so the UI reads like a spec sheet that happens to be about film, not a themed arcade.
- **Pick one accent and treat it as projector light.** A warm "lamp" amber (xenon/tungsten) on a cool neutral ramp. Retire the current HUD blue `#60a5fa`. The accent marks only lit or active things: the beam, the focused part, the current reel.
- **Type: keep the mono + grotesk pair.** JetBrains Mono for figure labels, readouts, timecodes and "credits". Space Grotesk (or Geist) for body. Optionally add one condensed display face for title cards. No novelty "film" fonts.
- **Use metaphors as labels, not as navigation mechanics.** "Reel 03", "Now Showing" and "Credits" are fine. A nav that only works by spinning a reel, scroll-driven projector playback, or a mandatory countdown intro is not. NN/g finds that scrolljacking hurts control, discoverability and task success.
- **Motion budget.** Grain and gate weave are subtle, static under reduced motion, and paused offscreen. Flicker must stay well under 3 flashes per second (WCAG 2.3.1), so prefer a slow luminance "breath" to a true 24fps flicker.
- **Route transitions: native View Transitions via React `<ViewTransition>`.** They already work in the App Router without config. Name the screen/figure for a shared-element morph ("cut" from programme card to screen) and zero the durations under `prefers-reduced-motion`.
- **Figures are images with an interactive layer.** Give the `<svg>` `role="img"` plus `aria-labelledby` (title + caption). Make hotspots real `<button>`s, or a parallel HTML legend list. Keep the live readout in an `aria-live="polite"` region. Visible focus rings (WCAG 2.4.7/2.4.11), 24px targets (2.5.8).
- **Text projected on the "screen" is still text.** It needs 4.5:1 against the *actual* rendered screen colour, including vignette, grain and gradients (WCAG 1.4.3). Hotspots and part outlines need 3:1 (1.4.11).
- **Performance.** The figures are the LCP risk and the rAF loops are the INP risk. SSR the static figure as the poster frame, hydrate the motion in a small client island, run one rAF per figure only while it is intersecting and the tab is visible, put `content-visibility:auto` on below-the-fold figures, and drop R3F from routes that no longer need it.
- **Borrow from:** Ciechanowski (paired prose and figure, global pause), Stripe Connect write-up (WAAPI, IntersectionObserver, reduced motion), Linear (calm, dimmed chrome so the content leads), Vercel Geist (mono/sans token discipline), IBM isometric guidelines (grid and angle rules).
- **Biggest risk is scope.** One projector plus N mechanisms is a lot of bespoke drawing. Ship home + experience first, and use a generic "film can" figure as the fallback for items without a custom mechanism.

---

## 1. Visual language & design system

**Principle:** a figure-driven site needs the *chrome* to be quieter than the figures. Linear's 2026 refresh explicitly dimmed the sidebar, softened borders and reduced icons "so the main content area takes precedence" ([Linear: A calmer interface](https://linear.app/now/behind-the-latest-design-refresh), [changelog](https://linear.app/changelog/2026-03-12-ui-refresh)). Apply the same idea: the nav, cards and text use the figure's own line weight and tones, so nothing competes with the drawings.

**Typography.**
- Mono + grotesk is the established "engineering document" pairing. Vercel's Geist system is typeset entirely in Geist Sans and Geist Mono, with Mono positioned for "code and tabular content" ([Geist](https://vercel.com/geist), [Geist font](https://vercel.com/font)). You already ship JetBrains Mono and Space Grotesk via `next/font`, so keep them. Swap to Geist only if you want tighter tabular figures.
- Roles:
  - Mono, uppercase, tracking around +0.08em: `FIG 03`, part callouts, timecodes (`01:02:14:08`), reel numbers, the credits roll.
  - Grotesk: body, card titles, captions.
- Film title cards and end credits classically use centred, wide-tracked caps with a two-column "role ... name" layout. Reuse that layout only for the About "credits" block. It doubles as a scannable skills/roles list.
- Use `font-variant-numeric: tabular-nums` on every live readout so digits don't jitter ([MDN font-variant-numeric](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric)).

**Colour tokens.** Start from a neutral ramp, add one accent, and include film-stock tints only as low-chroma surface hints.

| Token | Dark ("theatre") | Light ("print / blueprint paper") | Use |
|---|---|---|---|
| `--ink-0` bg | `#0b0b0c` | `#f4f1ea` (paper) | page |
| `--ink-1` surface | `#141416` | `#ebe6dc` | figure card |
| `--ink-2` line | `#2a2a2e` | `#c9c2b4` | 0.6px strokes, rules |
| `--ink-3` mid | `#6b6b72` | `#7a7366` | shading tone 3, meta text (check 4.5:1) |
| `--ink-4` fg | `#e8e6e1` | `#1a1917` | text, tone 1 |
| `--lamp` accent | `#ffb547` | `#c8701a` | beam, active part, focus ring |
| `--screen` | `#efeae0` | `#ffffff` | projected surface |

Four-tone shading means `ink-1..ink-4` on the faces of each solid (top, left, right, edge). The lamp is reserved for "lit" things, which gives the accent a story ("the projector's light") instead of being decoration. Validate every text pair against WCAG 1.4.3 (4.5:1) and every non-text UI pair against 1.4.11 (3:1) ([Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).

**Grid & spacing.**
- Isometric figures use the standard 30° grid. IBM's isometric illustration guidelines are a good public reference for angle, grid and stroke consistency across a family of figures ([IBM isometric style: design](https://www.ibm.com/design/language/illustration/isometric-style/design), [production](https://ibm.com/design/language/illustration/isometric-style/production)).
- Page layout: a 12-col grid with an 8px base step.
- The cinema screen is fixed at `aspect-ratio: 2.39 / 1` ([MDN aspect-ratio](https://developer.mozilla.org/en-US/docs/Web/CSS/aspect-ratio)).
- Figure cards are always the same anatomy: header row (`Fig n`, title, hint), canvas, live readout, legend, caption. Consistency across 10+ figures is what turns "illustrations" into a "system".

## 2. Cinema metaphors in IA: where they help, where they hurt

**Evidence.**
- Real-world metaphors aid learning ([NN/g Skeuomorphism](https://www.nngroup.com/articles/skeuomorphism/)), and matching users' language is heuristic #2 ([NN/g Match Between System and Real World](https://www.nngroup.com/articles/match-system-real-world/)).
- But a literal metaphor drags along limits from the source domain ([NN/g Anti-Mac Interface](https://www.nngroup.com/articles/anti-mac-interface/)), and users' mental models have strong inertia ([NN/g Mental Models](https://www.nngroup.com/articles/mental-models/)).
- Recruiters scanning a portfolio are task-focused. NN/g found task-focused users far less tolerant of scrolljacking, and it damaged "user control and freedom, discoverability, attention, efficiency, and task success" ([NN/g Scrolljacking 101](https://www.nngroup.com/articles/scrolljacking-101/)).

**Rule:** the nav keeps plain words with a cinema subtitle, e.g. `Experience · Reels`. Never replace the plain word.

| Metaphor | Verdict | How |
|---|---|---|
| Title sequence (home) | OK if ≤2s, skippable, not repeated | Plays once per session. A reduced-motion user sees the end frame. |
| Leader countdown (8-7-6…) | Risky | Only as a loading/Suspense fallback, never a gate in front of content. |
| Reels/scenes (experience) | Good | Each role is `REEL 0n`. The projector figure *is* the selector, with prev/next buttons and a plain list. |
| Now Showing / programme (projects) | Good | Poster-grid cards, each with a mechanism thumbnail. Filters stay ordinary chips. |
| Credits (about) | Good | Static two-column credits list. Do not auto-scroll it. |
| Intermission | Decorative only | A section divider or the 404. |
| Ticket stub (contact) | OK | Visual framing around a normal form or mailto. The "ADMIT ONE" perforation is decoration, and the fields are standard. |
| Spinning-reel nav, scroll-scrubbed projector | Avoid | Scrolljacking, and hides content behind a gesture. |

## 3. Motion

- **Reduced motion.** Honour `prefers-reduced-motion` ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)). WCAG 2.3.3 asks that motion triggered by interaction can be disabled ([Understanding 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)). Auto-playing loops longer than 5s need a pause control under 2.2.2 ([Understanding 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). A projector that runs forever needs a visible "Pause projector" control, the way Ciechanowski offers a global pause for all animations ([Mechanical Watch](https://ciechanow.ski/mechanical-watch/)).
- **Flicker.** A literal 24/48Hz shutter flicker on a large bright area is a seizure risk. WCAG 2.3.1 forbids more than 3 flashes in any one-second period above the general/red flash thresholds ([Understanding 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)). Instead, render the shutter *mechanically* (blade rotating in the figure) and give the screen at most a ±2–3% luminance drift below 1Hz.
- **Grain.**
  - Use an SVG `feTurbulence` noise ([MDN feTurbulence](https://developer.mozilla.org/en-US/docs/Web/SVG/Element/feTurbulence)), rendered once to a small tiling PNG/data-URI, then shift its `background-position` in steps with `transform`.
  - Do not re-run the filter every frame. Filters are paint-heavy.
  - Use `opacity` around 0.04–0.08 with `mix-blend-mode: overlay`.
  - Static under reduced motion.
- **Gate weave.** A ±0.5px translate on the projected content only, at irregular low frequency, via CSS `@keyframes` on `transform` (compositor-friendly). Off under reduced motion.
- **Route transitions.**
  - Next.js docs: "View transitions work in the App Router with no configuration". Import `ViewTransition` from `react`. `<Link>`/`router.push` navigations trigger them, browser Back/Forward do not, and the docs give a reduced-motion CSS block that zeros `::view-transition-*` durations ([Next.js View Transitions guide](https://nextjs.org/docs/app/guides/view-transitions), [React ViewTransition](https://react.dev/reference/react/ViewTransition), [MDN View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API)).
  - Your `template.jsx` already does enter/exit.
  - Add a shared `name="screen"` so the Now Showing poster morphs into the cinema screen. A "cut" is literally the metaphor.
  - Use `transitionTypes={['nav-forward']}` for reel next/prev.
  - Add `::view-transition { pointer-events: none; }` per the guide.
- **Easing.** Mechanical motion should look mechanical. The Geneva drive is intermittent by nature (dwell, then index), which is a gift: most frames are static, so the loop is cheap and calm. Avoid bouncy springs on the figures.
- **framer-motion.** Keep it for in-component micro-interactions only. Route transitions go through ViewTransition, so you don't need two systems animating the same thing.

## 4. Accessibility of interactive SVG figures

- **Name the figure.** Use `<svg role="img" aria-labelledby="fig3-title fig3-desc">` with `<title>`/`<desc>`. The ACT rule notes inconsistent support for bare `title`/`desc`, so the explicit role plus a name is the robust pattern ([W3C ACT rule 7d6734](https://www.w3.org/WAI/standards-guidelines/act/rules/7d6734/), [SVG-AAM](https://www.w3.org/TR/svg-aam/)).
- **But interactive children break `role="img"`**, because `img` hides its children from the accessibility tree. Two workable patterns:
  1. Static `role="img"` SVG, plus an *HTML* legend below it whose items are `<button>`s that highlight parts. This is recommended: keyboard and screen readers get a normal list, and the figure is presentation.
  2. `role="group"` on the SVG, with focusable hotspots as `<a>`/`tabindex="0"` elements that have `role="button"`, `aria-label`, and Enter/Space handlers. More work, more fragile.
- **The caption** (`<figure><figcaption>`) is the text alternative for the *idea* the mechanism explains, e.g. "The water mill: donations fill buckets; each full turn releases a payout." That's WCAG 1.1.1 for complex images ([WAI Images Tutorial: Complex images](https://www.w3.org/WAI/tutorials/images/complex/)).
- **Live readout.** Wrap it in `aria-live="polite"`, but throttle it to state *changes* ("Reel 3 loaded"), not per-frame numbers.
- **Focus.**
  - Visible focus is required (2.4.7), and must not be hidden by sticky chrome (2.4.11).
  - Use the lamp accent with a 2px offset ring.
  - Targets need to be at least 24×24 CSS px (2.5.8).
  - See [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [What's new in 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/).
- **Screen-like surfaces.** Measure contrast against the darkest/lightest pixel actually under the text after vignette, grain and gradients. On the "screen", keep the content panel a solid `--screen` fill and put the projection effects at the edges only.
- **Experience data must exist as HTML** (headings, lists, dates), not only inside the projected figure. That also keeps it searchable and indexable.

## 5. Performance (Next.js 16)

- **Targets:**
  - LCP ≤ 2.5s ([web.dev LCP](https://web.dev/articles/lcp))
  - INP ≤ 200ms ([web.dev INP](https://web.dev/articles/inp), [Optimize INP](https://web.dev/articles/optimize-inp))
  - CLS ≤ 0.1 ([web.dev CLS](https://web.dev/articles/cls))
- **Server-render the poster frame.** Render the projector SVG as a Server Component (static markup, zero JS). Then mount a small `'use client'` island that animates only the moving groups (shutter, Geneva star, reels) by setting `transform` attributes or CSS custom properties. Use `next/dynamic` for heavy or optional interactivity ([Next.js lazy loading](https://nextjs.org/docs/app/guides/lazy-loading), [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)).
- **Large inline SVG cost is DOM size and HTML bytes.** web.dev flags very large DOMs as slowing style and layout ([web.dev DOM size](https://web.dev/articles/dom-size-and-interactivity)).
  - Reuse repeated parts (sprocket holes, rivets, film frames) with `<symbol>`/`<use>`.
  - Round coordinates to 1 decimal.
  - Run figures through SVGO at build time.
  - Embedded raster images (the actual "film frames", project screenshots) should be `next/image`, or `<image href>` pointing to optimised files, not base64 blobs inside the SVG.
- **One rAF per figure, gated** ([MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)):
  - Start/stop the loop with IntersectionObserver ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)).
  - Also stop on `document.visibilityState === 'hidden'` ([MDN Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)).
  - Also stop under reduced motion.
  - Never call React `setState` per frame. Mutate refs/attributes directly. Use React state only for discrete changes like the current reel.
  - Prefer CSS animations on `transform`/`opacity` where possible. They can run off the main thread ([web.dev non-composited animations](https://developer.chrome.com/docs/lighthouse/performance/non-composited-animations)).
- **Below-the-fold figures:** `content-visibility: auto` with `contain-intrinsic-size`. Not on above-the-fold content, which delays the first render ([web.dev content-visibility](https://web.dev/articles/content-visibility), [Chrome: defer rendering heavy content](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/defer-rendering-heavy-content)).
- **Interactions:** keep event handlers minimal and yield after the visual update (web.dev INP guidance above).
- **R3F:** if the redesign is all SVG, remove `@react-three/fiber`/three from routes that don't use it. It is the largest client dependency, and SVG figures make it redundant for this theme.
- **Measure.** You already ship `@vercel/speed-insights`. Compare p75 INP/LCP before and after.

## 6. Examples & references (what to borrow)

Evidence is thin here: I could not find an award-winning *developer portfolio* that is specifically a projector or cinema technical figure. These are adjacent references, and the award listings were verified only at listing level.

| Reference | URL | Borrow |
|---|---|---|
| Bartosz Ciechanowski, *Mechanical Watch* | https://ciechanow.ski/mechanical-watch/ | Gold standard for prose interleaved with interactive mechanism figures. Global pause toggle. One mechanism concept per figure. |
| Stripe, *Connect: behind the front-end experience* | https://stripe.com/blog/connect-front-end-experience | Cube "building block" illustrations, WAAPI, IntersectionObserver-gated animation, `prefers-reduced-motion`. A near 1:1 template for the figure engineering. |
| Stripe, *Globe* | https://stripe.com/blog/globe | Treating one hero visual as a performance-budgeted product. |
| Linear design refresh | https://linear.app/now/behind-the-latest-design-refresh | Dimmed chrome, soft separators, content-first hierarchy. |
| Vercel Geist | https://vercel.com/geist | Token discipline, mono/sans roles, neutral ramps. |
| IBM isometric illustration | https://www.ibm.com/design/language/illustration/isometric-style/design | Angle, grid and stroke rules for a *family* of isometric figures. |
| Bruno Simon portfolio (Awwwards SOTM, Jan 2026, per listing) | https://www.awwwards.com/sites/brunos-portfolio | A single strong world-metaphor portfolio that works because a plain fallback exists. Also the cautionary example of how much build time it takes. |
| Awwwards Film & TV category | https://www.awwwards.com/inspiration_search/film-tv/ | Current film-studio sites (e.g. Beaucoup's *First Frame*, https://beaucoup.studio/en/projects/first-frame/) for title-card typography, credits layouts and grain restraint. |
| Next.js view-transitions demo | https://react-view-transitions-demo.labs.vercel.dev | Shared-element morph from a poster card to a hero, i.e. the "cut" to the screen. |

## 7. Recommendation

**Page structure**

1. **Home: "Title sequence".**
   - Hero is `Fig 1`, the projector, idle with its lamp on, beam hitting a small screen that shows the name and role line ("Forward Deployed Engineer · Enterprise AI").
   - Under it is the "Programme": three cards (Experience / Projects / About), each with a mini figure.
   - The title animation plays once per session, is skippable, and shows the end frame under reduced motion.
   - The LCP element is the SSR'd name text, not the SVG.
2. **Experience: "Reels".**
   - The full projector figure is on the left/top, and the 2.39:1 screen with curtains shows the selected role.
   - Selector: `REEL 01…0n` buttons plus prev/next. Changing reel indexes the Geneva drive, and the content crossfades via `<ViewTransition key={reel}>`.
   - Below the fold, every role is rendered as plain semantic HTML (timeline list) with its own mechanism figure. This replaces the current hologram HUD and carousel.
3. **Projects: "Now Showing".**
   - Poster grid, where each poster is the project's mechanism figure (water mill, gongfu tea set…) with title, year and stack in mono.
   - Detail opens with a shared-element morph from poster to screen.
   - Filters are plain chips.
4. **About: "Credits".**
   - Portrait plus a short bio, then a static two-column credits block (`DIRECTED BY / Eddy Lim`, `STACK / …`, `EDUCATION / B.Sc. Computer Science`).
   - No auto-scroll.
5. **Contact: "Box office".**
   - The ticket-stub card frames an ordinary form or copy-email button (keep the existing copy-to-clipboard).
   - Success state: the stub "tears" (reduced motion: instant).
6. **404: "Intermission".**
   - A figure of the projector with a broken film, captioned "Reel not found", with links back to the Programme.

**Token & typography spec (minimal)**

- Fonts: `--font-mono` JetBrains Mono (labels, readouts, credits, nav subtitles). `--font-sans` Space Grotesk (body, headings).
- Scale (rem): 0.75 / 0.875 / 1 / 1.25 / 1.75 / 2.5 / 4. Mono labels are 0.6875–0.75rem uppercase, +0.08em tracking.
- Colour: the table in §1, with exactly one accent (`--lamp`) and dark default. A light "print" theme is optional, phase 2.
- Lines: figures 0.6px (`vector-effect: non-scaling-stroke`, [MDN](https://developer.mozilla.org/en-US/docs/Web/SVG/Attribute/vector-effect)), UI rules 1px `--ink-2`.
- Radius 2–4px; spacing base 8px; screen `aspect-ratio: 2.39/1`.
- Motion: 150ms exit / 210ms enter / 400ms move (the Next.js guide's values). Mechanical easing is `cubic-bezier(.6,0,.4,1)` with dwell. All of it goes to zero under reduced motion.

**Risks**

1. **Drawing scope.** Bespoke isometric figures for every item could stall the redesign. Mitigate with a shared part library (`<symbol>`s) and a generic fallback figure.
2. **Metaphor overload.** Too many cinema puns hurt scannability. Keep the plain-word labels.
3. **Photosensitivity.** Literal shutter flicker would violate WCAG 2.3.1, so don't ship it.
4. **Accessibility of interactive SVG.** Using `role="img"` with focusable children hides them. Use the HTML legend pattern instead.
5. **Text contrast on the "screen".** Effects can drop it below 4.5:1. Keep a solid fill under text.
6. **LCP/INP regressions** from large inline SVG plus rAF. Mitigate with an SSR poster frame, gated loops and no per-frame setState.
7. **View Transitions limits.** No animation on browser Back/Forward. Safari/Firefox behaviour differs, but it degrades gracefully.
8. **Mobile.**
   - A 2.39:1 screen is very short on portrait phones. Let the screen frame widen to ~16:9 or stack under 640px, and treat the projector as a header illustration there.
   - Hover hints need tap equivalents.
9. **Dead weight.** framer-motion, R3F and ViewTransition overlap. Decide which one owns each kind of motion, and remove R3F if it's unused.

## Sources

- Linear: https://linear.app/now/behind-the-latest-design-refresh ; https://linear.app/changelog/2026-03-12-ui-refresh
- Vercel Geist: https://vercel.com/geist ; https://vercel.com/font
- IBM isometric style: https://www.ibm.com/design/language/illustration/isometric-style/design ; https://ibm.com/design/language/illustration/isometric-style/production
- NN/g: https://www.nngroup.com/articles/skeuomorphism/ ; https://www.nngroup.com/articles/scrolljacking-101/ ; https://www.nngroup.com/articles/mental-models/ ; https://www.nngroup.com/articles/anti-mac-interface/ ; https://www.nngroup.com/articles/match-system-real-world/
- Next.js: https://nextjs.org/docs/app/guides/view-transitions ; https://nextjs.org/docs/app/api-reference/config/next-config-js/viewTransition ; https://nextjs.org/docs/app/guides/lazy-loading ; https://nextjs.org/docs/app/getting-started/server-and-client-components
- React: https://react.dev/reference/react/ViewTransition
- MDN: https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API ; https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion ; https://developer.mozilla.org/en-US/docs/Web/SVG/Element/feTurbulence ; https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API ; https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame ; https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API ; https://developer.mozilla.org/en-US/docs/Web/CSS/aspect-ratio ; https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric ; https://developer.mozilla.org/en-US/docs/Web/SVG/Attribute/vector-effect
- W3C/WAI: https://www.w3.org/TR/WCAG22/ ; https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ ; https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html ; https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html ; https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html ; https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html ; https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html ; https://www.w3.org/WAI/tutorials/images/complex/ ; https://www.w3.org/WAI/standards-guidelines/act/rules/7d6734/ ; https://www.w3.org/TR/svg-aam/
- web.dev / Chrome: https://web.dev/articles/lcp ; https://web.dev/articles/inp ; https://web.dev/articles/optimize-inp ; https://web.dev/articles/cls ; https://web.dev/articles/dom-size-and-interactivity ; https://web.dev/articles/content-visibility ; https://developer.chrome.com/docs/modern-web-guidance/guides/performance/defer-rendering-heavy-content ; https://developer.chrome.com/docs/lighthouse/performance/non-composited-animations
- Examples: https://ciechanow.ski/mechanical-watch/ ; https://stripe.com/blog/connect-front-end-experience ; https://stripe.com/blog/globe ; https://www.awwwards.com/sites/brunos-portfolio ; https://www.awwwards.com/inspiration_search/film-tv/ ; https://beaucoup.studio/en/projects/first-frame/ ; https://react-view-transitions-demo.labs.vercel.dev

Verification note: the Next.js view-transitions guide was fetched in full. NN/g, W3C ACT, Awwwards and Linear claims were verified via search snippets. Several MDN/WCAG Understanding URLs are canonical paths cited from known structure and were not individually fetched.
