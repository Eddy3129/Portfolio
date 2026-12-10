# First person, doors and calligraphy — refinement pass

Date: 2026-12-10 · Builds on `2026-12-08-immersive-centre-design.md`

## Intent

Make the building feel like a place you stand in, not a model you look down on: eye-level views, real doors that
open as you walk through them, rooms closed in by full-height walls and ceilings, and calligraphy in the study that
reads as brush and ink rather than a system font.

## First person

- **Walls close round the camera.** The shell's partitions and street walls rise from their cutaway heights (4.6 m
  partitions, 1.1 m street sills) to full height as the camera comes down into a room, and sink as it lifts away. The
  rise follows the camera's height (`ENCLOSED.v` in `Shell.jsx`: 0 above 15 m, 1 below 9 m), so the lobby overview
  is unchanged and every flight between them is continuous. Lintels close every doorway over its doors.
- **Ceilings** appear whenever the camera is below them: the study's 井口天花 (zitan joists, coffers painted with a
  lotus roundel), the front desk's plaster coffers, cornice and ceiling roses, the cinema's acoustic tiles with
  downlights. The museum already had its vaults.
- **Walking between rooms.** Moving from one room to a neighbour joined on foot (front desk ↔ study, front desk ↔
  museum, and study ↔ museum through the front desk) is a walk at eye height (1.65 m) along a Catmull-Rom path:
  up to each door, through it, a stride beyond, round obstacles by per-door waypoints (`via`), to the destination's
  shot. The view looks ahead along the path and turns onto the destination in the last stretch; footsteps fall
  every 0.78 m with a slight head bob. Walks take 1.6–3.6 s. The cinema is entered at your seat: its two doors open
  onto the stadium rake, so moves into and out of it (and from the lobby) still lift over the walls.
- **Looking around.** Standing in any room, the view turns a little toward the pointer (±4° yaw, ±2° pitch), as the
  cinema seat already did. Not while reading the desk scroll (its text is pinned flat to the view) or seated at the
  typewriter.
- `prefers-reduced-motion` keeps every move an instant cut and the head still.

## Doors

`Doors.jsx`, placed from `DOORS` in `lib/centre/world.js`. Each doorway has a pair of hinged leaves (the street two
pairs and a mullion), a transom and casings on both faces. Four kinds:

| Doorway | Kind |
|---|---|
| study ↔ cinema, study ↔ front desk | a row of four narrow 隔扇 (the middle pair opens, the outer two are fixed) in cinnabar lacquer with gilt carving: a 燈籠框 lantern-frame lattice with 卡子花 flowers and 角花 brackets over glowing paper, cusped 海棠池 panels with 卷草 scrolls, a 如意 medallion on each skirt, a matching 橫披 transom |
| cinema ↔ museum | padded oxblood leather, buttoned with brass studs, brass edging, porthole and push plates |
| museum ↔ front desk | oak, glazed nearly full height, tall bronze pulls |
| street | bronze-framed glass, brass push bars (shown only from inside) |

Each door is modelled to its real anatomy:

- **隔扇** (Qing 六抹 form; a bay is closed by a row of narrow leaves, about 3:1, never a Western pair): two stiles (邊梃), six rails (抹頭); from the top a small panel (上縧環板), the lattice heart
  (格心), the middle panel (中縧環板) at hand height, the carved skirt (裙板), a low panel (下縧環板), divided 上六下四
  (six to four at the middle panel). No butt hinges: each leaf turns on pins of its hanging stile (門軸) held in a 連楹
  board above and a 門枕 block below, and stands on a raised wooden threshold (門檻). Bronze angle plates (面葉) over
  the joints round the middle panel, a 看葉 with a ring pull (門鈕) on the meeting stile.
- **Cinema**: hung on three butt hinges, a deep brass kick plate, push plates, a round vision panel, an overhead closer
  on the auditorium face.
- **Gallery and street**: on floor springs (a cover plate in the floor, a pivot at the head), no visible hinges; a
  flush threshold.

A door opens while the camera is walking and within reach of it, swinging away from the walker (quick off the
latch, slowing to the stop), and falls shut once they are past, with procedural latch and thump sounds.

## Calligraphy

- The study's characters were drawn with macOS-only fonts (Xingkai, Kaiti); elsewhere they fell back to a plain
  sans. Two subset fonts are now bundled (`public/fonts`, SIL OFL): **Yuji Boku** (a wet brush) for the plaque, the
  couplet, the scroll frontispieces and signatures, and **LXGW WenKai TC** (regular script) for small text, seals and
  any character the brush lacks. `scripts/subset-brush-fonts.mjs` rebuilds the subsets from the characters used.
  The study suspends (its own `Suspense`) until they load, so no texture paints with the wrong face.
- `brushChar` now writes each character as ink on rice paper: uneven tone (paler watery pools, darker wet ones, the
  paper's fibres through the stroke), dry-brush 飛白 as split bristle tracks, ink bleed 洇 as a soft halo, and a
  slight turn and size change per character. The plaque runs from wet to dry across its four characters, as one
  loading of the brush would; gold on the couplet barely bleeds.

## Front desk (/contact): no drawer

The letter form used to sit in a card on the right of the screen, beside the room. It is gone: the room is the form.

- **Standing in the room** the page is a film title over the scene: kicker, "Write me a letter", a short lede, one
  call to action ("Sit at the typewriter") and the email, GitHub and LinkedIn links in a line under it, on a soft
  scrim at the bottom so it reads on the terrazzo. The camera is framed so the writing table sits right of the title.
- **Seated** the camera looks down at the typewriter and the letter is typed straight onto the 3D sheet. The fields
  are real, focusable inputs kept out of sight; a slim bar at the bottom centre switches between Letter, Signed and
  Reply to (each marked once filled), carries the hint or the error, and holds Stand up (Esc) and Post. Empty name
  and email lines on the sheet carry faint pencilled guides. Validation moves focus to the missing field; hCaptcha is
  invisible and runs on Post.
- **Posted** a centred caption replaces the bar while the letter is folded into the tray, with Write another and
  Stand up.
- On phones the bar wraps to two rows.

## Second pass: anatomy, shading, sound, controls

Each object below was modelled from how the real one is made, part by part.

### Models

| Room | Object | Anatomy modelled |
| --- | --- | --- |
| Museum | travertine | large slabs (about 0.8 x 1.6 m) in running bond, hairline joints, bedding veins, sparse voids stretched along the bed |
| Museum | floor | quartersawn white oak: long pale boards, end-matched, straight grain, the odd ray fleck |
| Museum | bench | walnut deck on a blackened flat-bar steel frame (two inverted-U legs, stretcher, glides), a diamond-buttoned saddle-leather cushion with piped welts |
| Museum | vaults | the halves fixed (one lay below the springing line); concrete lit by bounced daylight, silver at the crown; a gull-wing perforated aluminium reflector under each slot; travertine lunettes at the ends with an arc of daylight round them |
| Museum | track lights | extruded track with its slot and end caps, clip-in adapter, stem, yoke with tilt knuckles, finned can, bezel, snoot, lens |
| Front desk | chair | Thonet No. 14: one rod for back legs and outer hoop, inner hoop, splayed front legs, leg ring, deep seat band, six-way cane |
| Front desk | banker's lamp | Emeralite: stepped ogee foot, stem from its back edge, harp with tilt knuckles, cased-glass shade (green over opal) with closed ends, bead pull chain |
| Front desk | service bell | japanned base on felt, nickel gong in a flared dome, post, domed plunger |
| Front desk | wall clock | Vienna regulator: glazed walnut case, pediment and finials, two-piece dial (enamel ring, guilloché centre, small seconds), blued spade hands, one weight, seconds pendulum with lenticular bob |
| Cinema | seats | tip-up seats (folded when empty, down where someone sits), velvet back on a hard shell with a brass seat plate, shared iron standards with arms, velvet sheen |
| Study | lanterns | swing on their cords as metre-long pendulums; candle light wavers |
| Study | floor | 金砖: oiled fired-clay tiles two chi square in straight courses, hairline joints, mottled tones, a roughness map for the polish |
| Front desk | terrazzo | graded angular chips in a cement matrix, brass divider strips, a dark green border band with its own strips |
| Front desk | rug | a Heriz: madder field with abrash bands, stepped indigo medallion with hooks and pendants, spandrels, scattered motifs, rosette-and-turtle main border between toothed guards, knot grid, wear by the chair, wool sheen, warp fringe at the short ends |
| Museum | floor tone | boards sorted close in colour, finer grain, quieter joints |
| Front desk | pigeonholes | envelopes with handwritten addresses, perforated stamps, ring postmarks with cancelling waves, airmail borders, manila; room keys with turned fobs on cup hooks in some empty slots |
| Front desk | pendants | lathe-turned canopy, fitter with three set screws, necked opal globe |
| Cinema | audience | sitters modelled as silhouettes: sloping trapezius, deltoids, hanging arms, a neck narrower than the head, egg-shaped skull with ears, five hair styles; heads settle and turn a little |
| Cinema | exits | front exits by the stage: flush steel leaves, panic bars (chassis, push bar, latch case), kick plates, a green ISO 7010 running-man lightbox that stays lit |
| Cinema | booth | hangs out over the last rows (it was hidden behind the shell wall); plastered inside, lit by a green-shaded work lamp |

### Things you can touch

- **Front desk:** ring the service bell; pull the lamp's chain, and the filament fades rather than cuts.
- **Museum:** a flicked turntable rumbles on its bearing.
- **Study:** the desk scroll rustles open and taps to rest.
- **Hover tips:** a small cream notice beside the cursor names what you can do with the thing under it (ring the bell, pull the chain, walk up to an exhibit, step into a room, sit at the typewriter).

### Shading

- **Ambient occlusion** (N8AO, half resolution, 0.6 m radius) darkens where things meet.
  - Off on touch devices and machines with fewer than four cores.
  - `?ao` forces it on and `?noao` forces it off.
- **Loading:** the building fades in once it has drawn, with a filament loader until then.

### Sound

Each room has an ambience: a bed, a few sources, and a generated reverb sized to the room. Rooms crossfade on navigation.

| Room | Ambience |
| --- | --- |
| Front desk | marble hall, regulator tick (tick and tock differ, on whole seconds of the page clock, in step with the pendulum), traffic outside, far footsteps |
| Museum | air handling, case-light hum, far footsteps in the vault |
| Study | charcoal, kettle at a simmer, bronze eave bells |
| Cinema | room tone under the projector |

- **Study tea:** the pour sounds as a stream into clay, brighter as it falls further; the last drops plink.
- **Cinema house:** an occasional cough down the rows, a seat creak, a coat rustling, all mostly reverb.
- **Limiter:** a brickwall limiter after the compressor so stacked sounds cannot clip.
- **Footsteps** are voiced by the floor: terrazzo, oak, the study's clay tiles (a dense knock with a little ring), or carpet.
- **Links and buttons** get:
  - a rollover breath;
  - a key press;
  - a rising figure for links to another room, unless their own handler already made a sound.

### Controls and icons

- **Lobby rooms:** door plates with a sign per room (reel, case, book, nib), a lit transom strip, and a leaning arrow.
- **Front desk buttons:** sealing wax with a nib and an envelope; links show their logos; Copy pops a check.
- **Cinema transport:** domed projector keys, with a lit play key.
- **Museum:** text glyphs replaced with icons.
- **Sound toggle:** speaker icons and a breathing level meter.
- **Mobile menu:** a directory of the rooms.
- **Keyboard:** `1`–`4` walk to the rooms, `0` back to the lobby, `M` toggles sound, `?` (or the corner key button) opens a card of every key, including the current room's. Space plays and pauses the reel.

## Transitions between rooms

One move in three beats, as a film cuts between scenes (`components/centre/Travel.jsx`):

- **Leave:** the old page lifts away (view transition); letterbox bars close in.
- **Travel:**
  - Rooms that don't join on foot (and the lobby): the camera moves like a crane on a cubic path, rising out of the room, gliding over the building and coming down into the next. It uses a quintic ease, the gaze holds then pans ahead of the move, the lens opens a few degrees at speed, and it banks slightly into the sideways part.
  - From the overview it glides out level rather than climbing.
  - A title card announces the room: number, page, name letter by letter, its line.
  - Walking through a door gets slim bars and a lower-third caption instead, so the view stays clear.
- **Land:** when the camera is at rest the bars open, the card lifts away, an arrival chord sounds on the room's own note, and only then does the page's text and controls fade in.
  - The page is held back with `html[data-travel]`, and its view-transition snapshot is hidden too.
  - A 7 s cap releases it whatever happens.
- **Root cross-fade:** the default root cross-fade is turned off; it froze the canvas for a moment on every navigation.
- **Entrances:** each page's pieces (the lobby's kicker, name, role, lede and door plates in turn; the museum head and hint; the study hint; the cinema controls; the desk intro) rise in, staggered, at the moment of landing.
  - The animations are gated on `html:not([data-travel])`, so they don't play unseen while the page is held.
- **Sound follows the camera:** while craning, the building's air plays; the next room's ambience fills in on landing.
- **First load:** the lobby opens on an establishing shot, a slow 4 s push-in from further out and higher while the world fades in.
- **No travel** with reduced motion or without the 3D world.

## Diagnostics

- `?travel` (with `?flat`): play the travel card without the 3D world; it holds for the full 7 s cap.

- `?ao` / `?noao`: force ambient occlusion on or off.

`?cam=x,y,z,tx,ty,tz[,fov]` pins the camera (in the cinema too: the seated head-turn is held still); `?slow=N` plays camera moves N times slower.
